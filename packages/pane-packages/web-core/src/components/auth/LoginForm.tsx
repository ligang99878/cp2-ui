'use client';

import { useState, useEffect } from 'react';
import { Form, Input, Button, Checkbox, Spin, Card, List, Tag, Select, Tooltip } from 'antd';
import { BankOutlined } from '@ant-design/icons';
import { designTokens } from '../../styles/design-tokens';
import { useAuthStore } from '../../stores/auth.store';
import { useSiteConfig } from '../../context/SiteConfigContext';
import '../../styles/login-form.css';

type User = Record<string, unknown>;

/** axios 网络层错误中文映射 */
function getErrorMessage(e: { data?: { message?: string }; message?: string }, fallback: string): string {
  if (e?.data?.message) return e.data.message;
  if (e?.message === 'Network Error') return '网络连接失败，请检查网络或稍后重试';
  if (e?.message?.includes('timeout')) return '请求超时，请稍后重试';
  if (e?.message?.includes('status code 500')) return '服务器内部错误，请稍后重试或联系管理员';
  if (e?.message?.includes('status code 502') || e?.message?.includes('status code 503') || e?.message?.includes('status code 504'))
    return '服务暂时不可用，请稍后重试';
  if (e?.message?.includes('status code 400')) return '请求参数有误，请检查输入内容';
  if (e?.message?.includes('status code 401')) return '用户名或密码错误';
  if (e?.message?.includes('status code 403')) return '无访问权限，请联系管理员';
  if (e?.message?.includes('status code 404')) return '请求的资源不存在';
  if (e?.message?.startsWith('Request failed with status code')) return '请求失败，请稍后重试';
  return e?.message || fallback;
}

export interface LoginFormProps {
  /** Called after setAuth succeeds. Use for navigation. */
  onSuccess?: (user: User, accessToken: string) => void;
  /** 初始登录模式（用于从外部 URL 参数预选注册等场景） */
  initialMode?: 'password' | 'code' | 'forgot' | 'register';
}

export default function LoginForm({ onSuccess, initialMode }: LoginFormProps) {
  const { authApiClient, apiClient } = useSiteConfig();
  const client = authApiClient ?? apiClient;
  const setAuth = useAuthStore((s) => s.setAuth);
  const setPreAuth = useAuthStore((s) => s.setPreAuth);
  const clearPreAuth = useAuthStore((s) => s.clearPreAuth);
  const preAuthToken = useAuthStore((s) => s.preAuthToken);
  const pendingMemberships = useAuthStore((s) => s.pendingMemberships);
  const preAuthUser = useAuthStore((s) => s.preAuthUser);
  const [loading, setLoading] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loginMode, setLoginMode] = useState<'password' | 'code' | 'forgot' | 'register'>(initialMode ?? 'password');
  const [forgotStep, setForgotStep] = useState<'phone' | 'reset'>('phone');
  const [codeSending, setCodeSending] = useState(false);
  const [codeCountdown, setCodeCountdown] = useState(0);
  const [registerStep, setRegisterStep] = useState<'info' | 'verify'>('info');
  const [registerInfo, setRegisterInfo] = useState({ name: '', industryId: '', adminPhone: '', adminRealName: '' });
  const [industries, setIndustries] = useState<{ id: string; name: string }[]>([]);
  const [industriesLoading, setIndustriesLoading] = useState(false);

  // Show session termination reason if redirected from 401
  useEffect(() => {
    const reason = sessionStorage.getItem('auth_logout_reason');
    if (reason) {
      setError(reason);
      sessionStorage.removeItem('auth_logout_reason');
    }
  }, []);

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    setError('');
    try {
      const res = await client.post('/auth/login', { ...values, rememberMe });
      // 兼容后端 TransformInterceptor 包装：拦截器通常已解包，但防御性回退
      const data = res.data?.data ?? res.data;

      if (data.type === 'select-tenant') {
        setPreAuth(data.preAuthToken, data.user, data.memberships);
        return;
      }

      const { accessToken, refreshToken, user } = data;
      setAuth(user, accessToken, refreshToken);
      // 等待 persist 完成写入 localStorage
      await new Promise((r) => setTimeout(r, 50));
      onSuccess?.(user, accessToken);
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '用户名或密码错误'));
    } finally {
      setLoading(false);
    }
  };

  /** 发送登录验证码 */
  const onSendCode = async (phone: string) => {
    if (!phone || codeCountdown > 0) return;
    setCodeSending(true);
    setError('');
    try {
      await client.post('/auth/login/send-code', { phone });
      // 启动 60 秒倒计时
      setCodeCountdown(60);
      const timer = setInterval(() => {
        setCodeCountdown((prev) => {
          if (prev <= 1) { clearInterval(timer); return 0; }
          return prev - 1;
        });
      }, 1000);
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '发送验证码失败'));
    } finally {
      setCodeSending(false);
    }
  };

  /** 验证码登录 */
  const onCodeLogin = async (values: { phone: string; code: string }) => {
    setLoading(true);
    setError('');
    try {
      const res = await client.post('/auth/login-by-code', { ...values, rememberMe });
      // 兼容后端 TransformInterceptor 包装：拦截器通常已解包，但防御性回退
      const data = res.data?.data ?? res.data;

      if (data.type === 'select-tenant') {
        setPreAuth(data.preAuthToken, data.user, data.memberships);
        return;
      }

      const { accessToken, refreshToken, user } = data;
      setAuth(user, accessToken, refreshToken);
      await new Promise((r) => setTimeout(r, 50));
      onSuccess?.(user, accessToken);
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '验证码错误或已过期'));
    } finally {
      setLoading(false);
    }
  };

  /** 忘记密码-发送验证码 */
  const onForgotSendCode = async (phone: string) => {
    if (!phone || codeCountdown > 0) return;
    setCodeSending(true);
    setError('');
    try {
      await client.post('/auth/forgot-password/send-code', { phone });
      setCodeCountdown(60);
      const timer = setInterval(() => {
        setCodeCountdown((prev) => {
          if (prev <= 1) { clearInterval(timer); return 0; }
          return prev - 1;
        });
      }, 1000);
      setForgotStep('reset');
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '发送验证码失败'));
    } finally {
      setCodeSending(false);
    }
  };

  /** 忘记密码-重置密码 */
  const onResetPassword = async (values: { phone: string; code: string; newPassword: string }) => {
    setLoading(true);
    setError('');
    try {
      await client.post('/auth/forgot-password/reset', values);
      setLoginMode('password');
      setForgotStep('phone');
      setError('');
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '密码重置失败'));
    } finally {
      setLoading(false);
    }
  };

  /** 获取注册可选行业列表 */
  useEffect(() => {
    if (loginMode !== 'register') return;
    if (industries.length > 0) return; // 已加载过则跳过
    setIndustriesLoading(true);
    client.get('/tenants/register/industries')
      .then((res) => {
        const data = res.data?.data ?? res.data;
        setIndustries(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        // 行业列表加载失败不阻塞注册流程
        setIndustries([]);
      })
      .finally(() => setIndustriesLoading(false));
  }, [loginMode, industries.length, client]);

  /** 注册-发送验证码 */
  const onRegisterSendCode = async (phone: string) => {
    if (!phone || codeCountdown > 0) return;
    setCodeSending(true);
    setError('');
    try {
      await client.post('/tenants/register/send-code', { phone });
      setCodeCountdown(60);
      const timer = setInterval(() => {
        setCodeCountdown((prev) => {
          if (prev <= 1) { clearInterval(timer); return 0; }
          return prev - 1;
        });
      }, 1000);
      setRegisterStep('verify');
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '发送验证码失败'));
    } finally {
      setCodeSending(false);
    }
  };

  /** 注册-提交注册 */
  const onRegister = async (values: { name: string; industryId: string; adminPhone: string; adminRealName: string; verificationCode: string; adminPassword: string }) => {
    setLoading(true);
    setError('');
    try {
      await client.post('/tenants/register', values);
      // 注册成功，切回登录模式
      setLoginMode('password');
      setRegisterStep('info');
      setRegisterInfo({ name: '', industryId: '', adminPhone: '', adminRealName: '' });
      setError('');
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '注册失败'));
    } finally {
      setLoading(false);
    }
  };

  const onSelectTenant = async (membershipId: string) => {
    if (!preAuthToken) return;
    setSelectingId(membershipId);
    setError('');
    try {
      const res = await client.post('/auth/select-tenant', {
        membershipId,
        preAuthToken,
      });
      // 兼容后端 TransformInterceptor 包装：拦截器通常已解包，但防御性回退
      const { accessToken, refreshToken, user } = res.data?.data ?? res.data;
      setAuth(user, accessToken, refreshToken);
      onSuccess?.(user, accessToken);
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      setError(getErrorMessage(e, '选择租户失败'));
    } finally {
      setSelectingId(null);
    }
  };

  // ── 输入框样式（antd 原生 size="large"，仅微调高度） ──
  const inputStyle: React.CSSProperties = {
    height: 44,
  };

  const codeButtonStyle: React.CSSProperties = {
    height: 44,
    whiteSpace: 'nowrap',
  };

  // 主按钮样式由 .login-form .ant-btn-primary CSS 控制（品牌蓝胶囊）
  const submitButtonStyle: React.CSSProperties = {
    marginTop: designTokens.spacing03,
  };

  // ── Tenant selection view ──
  if (preAuthToken && pendingMemberships && preAuthUser) {
    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          fontFamily:
            "'Inter','SF Pro Display','PingFang SC','Microsoft YaHei',-apple-system,BlinkMacSystemFont,sans-serif",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#0078d4',
            marginBottom: designTokens.spacing03,
          }}
        >
          welcome · select tenant
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            marginBottom: designTokens.spacing03,
            color: 'rgba(0, 0, 0, 0.88)',
            letterSpacing: '0.01em',
            lineHeight: 1.2,
          }}
        >
          选择租户
        </div>
        <div
          style={{
            fontSize: 13,
            color: 'rgba(0, 0, 0, 0.55)',
            marginBottom: designTokens.spacing06,
            lineHeight: 1.55,
          }}
        >
          {preAuthUser.realName || preAuthUser.username}，请选择要进入的租户
        </div>

        {error && (
          <div
            style={{
              width: '100%',
              marginBottom: designTokens.spacing05,
              color: '#ff4d4f',
              fontSize: 13,
              textAlign: 'center',
            }}
          >
            {error}
          </div>
        )}

        <List
          style={{ width: '100%' }}
          dataSource={pendingMemberships}
          renderItem={(m) => (
            <Card
              key={m.id}
              hoverable
              style={{
                marginBottom: designTokens.spacing03,
                borderRadius: 8,
                cursor: selectingId ? 'not-allowed' : 'pointer',
                backgroundColor: '#ffffff',
                border: '1px solid rgba(0, 0, 0, 0.08)',
              }}
              bodyStyle={{ padding: `${designTokens.spacing05}px ${designTokens.spacing05}px` }}
              onClick={() => !selectingId && onSelectTenant(m.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
                  <BankOutlined style={{ fontSize: 18, color: '#0078d4' }} />
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 14, color: 'rgba(0, 0, 0, 0.88)' }}>
                      {m.tenantName}
                    </div>
                    <div style={{ fontSize: 12, color: 'rgba(0, 0, 0, 0.55)' }}>
                      {m.tenantCode} · {m.displayName || m.memberType}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
                  <Tag color={m.identityType === 'platform' ? 'purple' : 'blue'}>
                    {m.identityType}
                  </Tag>
                  {selectingId === m.id && <Spin size="small" />}
                </div>
              </div>
            </Card>
          )}
        />

        <Button
          type="link"
          style={{ marginTop: designTokens.spacing03, color: 'rgba(0, 0, 0, 0.55)' }}
          onClick={() => {
            clearPreAuth();
            setError('');
          }}
        >
          返回登录
        </Button>
      </div>
    );
  }

  // ── Login form view ──
  return (
    <div
      className="login-form"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        fontFamily:
          "'Inter','SF Pro Display','PingFang SC','Microsoft YaHei','Source Han Sans CN',-apple-system,BlinkMacSystemFont,sans-serif",
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        textRendering: 'optimizeLegibility',
      }}
    >
      {/* Header（prototype · welcome-eyebrow + login-title + login-sub） */}
      <header
        className="login-header"
        style={{
          width: '100%',
          marginBottom: designTokens.spacing06,
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: designTokens.spacing02,
        }}
      >
        <a
          href="/website/index.html"
          className="back-to-home"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            fontSize: 13,
            color: '#0078D4',
            textDecoration: 'none',
            transition: 'color 0.2s ease',
            lineHeight: '22px',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = '#006cbd'; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = '#0078D4'; }}
        >
          返回首页
        </a>
        <span
          className="welcome-eyebrow"
          style={{
            color: '#0078d4',
            fontSize: 11,
            letterSpacing: '0.28em',
            textTransform: 'uppercase' as const,
            display: 'inline-flex',
            alignItems: 'center',
            gap: designTokens.spacing03,
            marginBottom: designTokens.spacing03,
          }}
        >
          <span
            className="eb-dot"
            aria-hidden="true"
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: '#0078d4',
            }}
          />
          {loginMode === 'forgot'
            ? '找回密码 · ZQIANLI'
            : loginMode === 'register'
            ? '注册账号 · ZQIANLI'
            : '欢迎回来 · ZQIANLI'}
        </span>
        <h2
          className="login-title"
          style={{
            margin: 0,
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '0.01em',
            color: 'rgba(0, 0, 0, 0.88)',
          }}
        >
          {loginMode === 'forgot' ? '找回密码' : loginMode === 'register' ? '注册账号' : '登录工作台'}
        </h2>
        <p
          className="login-sub"
          style={{
            margin: `${designTokens.spacing02}px 0 0`,
            color: 'rgba(0, 0, 0, 0.55)',
            fontSize: 13,
            letterSpacing: '0.04em',
          }}
        >
          {loginMode === 'forgot'
            ? '重置您的账户密码'
            : loginMode === 'register'
            ? '创建您的企业账户'
            : '访问您的制造数据管理系统'}
        </p>
      </header>

      {/* Form area */}
      <div
        style={{
          width: '100%',
        }}
      >
        {loginMode === 'password' ? (
        <Form
          layout="vertical"
          onFinish={onFinish}
          autoComplete="off"
          size="large"
          style={{ width: '100%' }}
        >
          <Form.Item
            name="username"
            rules={[
              { required: true, message: '请输入账号' },
              { min: 3, message: '账号至少3个字符' },
            ]}
            style={{ marginBottom: designTokens.spacing03 }}
          >
            <Input
              placeholder="请输入账号"
              autoComplete="username"
              style={inputStyle}
              data-testid="login-username-input"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6个字符' },
            ]}
            style={{ marginBottom: designTokens.spacing03 }}
          >
            <Input
              type="password"
              placeholder="请输入密码"
              autoComplete="current-password"
              style={inputStyle}
              data-testid="login-password-input"
              suffix={
                <Tooltip title="忘记密码？">
                  <button
                    type="button"
                    className="field-help"
                    aria-label="密码帮助"
                    onClick={() => {
                      setLoginMode('forgot');
                      setError('');
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .9-1 1.7M12 17h.01" />
                    </svg>
                  </button>
                </Tooltip>
              }
            />
          </Form.Item>

          <div
            className="form-meta"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              margin: `${designTokens.spacing01}px ${designTokens.spacing01}px ${designTokens.spacing02}px`,
              fontSize: 13,
            }}
          >
            <Checkbox
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            >
              <span style={{ color: 'rgba(0, 0, 0, 0.65)', letterSpacing: '0.04em' }}>
                保持登录
              </span>
            </Checkbox>
            <a
              className="alt-link"
              role="button"
              tabIndex={0}
              onClick={() => {
                setLoginMode('code');
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLoginMode('code');
                  setError('');
                }
              }}
            >
              验证码登录
            </a>
          </div>

          {error && (
            <div
              style={{
                width: '100%',
                marginBottom: designTokens.spacing05,
                color: '#ff4d4f',
                fontSize: 14,
                textAlign: 'center',
                animation: 'shake 0.3s ease-in-out',
              }}
            >
              {error}
            </div>
          )}

          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={submitButtonStyle}
              data-testid="login-submit-button"
            >
              登 录
            </Button>
          </Form.Item>
        </Form>
        ) : loginMode === 'code' ? (
        <Form
          layout="vertical"
          onFinish={onCodeLogin}
          autoComplete="off"
          size="large"
          style={{ width: '100%' }}
        >
          <Form.Item
            name="phone"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' },
            ]}
            style={{ marginBottom: designTokens.spacing03 }}
          >
            <Input
              placeholder="请输入手机号"
              style={inputStyle}
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: designTokens.spacing05 }}>
            <div style={{ display: 'flex', gap: designTokens.spacing03 }}>
              <Form.Item name="code" noStyle rules={[{ required: true, message: '请输入验证码' }]}>
                <Input
                  placeholder="请输入验证码"
                  style={{ ...inputStyle, flex: 1 }}
                />
              </Form.Item>
              <Form.Item shouldUpdate noStyle>
                {({ getFieldValue }) => (
                  <Button
                    disabled={codeCountdown > 0}
                    loading={codeSending}
                    onClick={() => onSendCode(getFieldValue('phone'))}
                    style={{
                      ...codeButtonStyle,
                      color: codeCountdown > 0 ? 'rgba(0, 0, 0, 0.45)' : '#0078d4',
                    }}
                  >
                    {codeCountdown > 0 ? `${codeCountdown}s` : '获取验证码'}
                  </Button>
                )}
              </Form.Item>
            </div>
          </Form.Item>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              marginBottom: designTokens.spacing06,
              fontSize: 13,
            }}
          >
            <Checkbox
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            >
              <span style={{ color: 'rgba(0, 0, 0, 0.65)', letterSpacing: '0.04em' }}>
                保持登录
              </span>
            </Checkbox>
            <a
              className="alt-link"
              role="button"
              tabIndex={0}
              onClick={() => { setLoginMode('password'); setError(''); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLoginMode('password');
                  setError('');
                }
              }}
            >
              密码登录
            </a>
          </div>

          {error && (
            <div
              style={{
                width: '100%',
                marginBottom: designTokens.spacing05,
                color: '#ff4d4f',
                fontSize: 14,
                textAlign: 'center',
                animation: 'shake 0.3s ease-in-out',
              }}
            >
              {error}
            </div>
          )}

          <Form.Item style={{ marginBottom: designTokens.spacing05 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={submitButtonStyle}
            >
              登 录
            </Button>
          </Form.Item>
        </Form>
        ) : loginMode === 'forgot' ? (
        <Form
          layout="vertical"
          onFinish={forgotStep === 'phone' ?
            (values) => onForgotSendCode(values.phone) :
            onResetPassword
          }
          autoComplete="off"
          size="large"
          style={{ width: '100%' }}
        >
          {forgotStep === 'phone' ? (
            <>
              <Form.Item
                name="phone"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' },
                ]}
                style={{ marginBottom: designTokens.spacing05 }}
              >
                <Input
                  placeholder="请输入注册手机号"
                  style={inputStyle}
                />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item
                name="phone"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' },
                ]}
                style={{ marginBottom: designTokens.spacing03 }}
              >
                <Input
                  placeholder="请输入手机号"
                  disabled
                  style={inputStyle}
                />
              </Form.Item>
              <Form.Item style={{ marginBottom: designTokens.spacing03 }}>
                <div style={{ display: 'flex', gap: designTokens.spacing03 }}>
                  <Form.Item name="code" noStyle rules={[{ required: true, message: '请输入验证码' }]}>
                    <Input
                      placeholder="请输入验证码"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                  </Form.Item>
                  <Form.Item shouldUpdate noStyle>
                    {({ getFieldValue }) => (
                      <Button
                        disabled={codeCountdown > 0}
                        loading={codeSending}
                        onClick={() => onForgotSendCode(getFieldValue('phone'))}
                        style={{
                          ...codeButtonStyle,
                          color: codeCountdown > 0 ? 'rgba(0, 0, 0, 0.45)' : '#0078d4',
                        }}
                      >
                        {codeCountdown > 0 ? `${codeCountdown}s` : '获取验证码'}
                      </Button>
                    )}
                  </Form.Item>
                </div>
              </Form.Item>
              <Form.Item
                name="newPassword"
                rules={[
                  { required: true, message: '请输入新密码' },
                  { min: 6, message: '密码至少6个字符' },
                ]}
                style={{ marginBottom: designTokens.spacing05 }}
              >
                <Input
                  type="password"
                  placeholder="请设置新密码"
                  style={inputStyle}
                />
              </Form.Item>
            </>
          )}

          {error && (
            <div
              style={{
                width: '100%',
                marginBottom: designTokens.spacing05,
                color: '#ff4d4f',
                fontSize: 14,
                textAlign: 'center',
                animation: 'shake 0.3s ease-in-out',
              }}
            >
              {error}
            </div>
          )}

          <Form.Item style={{ marginBottom: designTokens.spacing05 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={forgotStep === 'phone' ? codeSending : loading}
              block
              style={submitButtonStyle}
            >
              {forgotStep === 'phone' ? '获取验证码' : '重置密码'}
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center' }}>
            <span
              style={{
                fontSize: 13,
                color: 'rgba(0, 0, 0, 0.55)',
                cursor: 'pointer',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#0078d4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'rgba(0, 0, 0, 0.55)'; }}
              onClick={() => { setLoginMode('password'); setForgotStep('phone'); setError(''); }}
            >
              返回登录
            </span>
          </div>
        </Form>
        ) : (
        <Form
          layout="vertical"
          onFinish={registerStep === 'info' ?
            async (values) => {
              setRegisterInfo({ name: values.name, industryId: values.industryId, adminPhone: values.adminPhone, adminRealName: values.adminRealName });
              await onRegisterSendCode(values.adminPhone);
            } :
            async (values) => {
              await onRegister({
                name: registerInfo.name,
                industryId: registerInfo.industryId,
                adminPhone: registerInfo.adminPhone,
                adminRealName: registerInfo.adminRealName,
                verificationCode: values.verificationCode,
                adminPassword: values.adminPassword,
              });
            }
          }
          autoComplete="off"
          size="large"
          style={{ width: '100%' }}
        >
          {registerStep === 'info' ? (
            <>
              <Form.Item
                name="name"
                rules={[{ required: true, message: '请输入企业名称' }]}
                style={{ marginBottom: designTokens.spacing03 }}
              >
                <Input
                  placeholder="请输入企业名称"
                  style={inputStyle}
                />
              </Form.Item>
              <Form.Item
                name="industryId"
                rules={[{ required: true, message: '请选择所属行业' }]}
                style={{ marginBottom: designTokens.spacing03 }}
              >
                <Select
                  placeholder="请选择所属行业"
                  loading={industriesLoading}
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  options={industries.map((i) => ({ label: i.name, value: i.id }))}
                />
              </Form.Item>
              <Form.Item
                name="adminRealName"
                rules={[{ required: true, message: '请输入管理员姓名' }]}
                style={{ marginBottom: designTokens.spacing03 }}
              >
                <Input
                  placeholder="请输入管理员姓名"
                  style={inputStyle}
                />
              </Form.Item>
              <Form.Item
                name="adminPhone"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' },
                ]}
                style={{ marginBottom: designTokens.spacing05 }}
              >
                <Input
                  placeholder="请输入手机号"
                  style={inputStyle}
                />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item
                name="adminPhone"
                style={{ marginBottom: designTokens.spacing03 }}
              >
                <Input
                  disabled
                  style={inputStyle}
                />
              </Form.Item>
              <Form.Item style={{ marginBottom: designTokens.spacing03 }}>
                <div style={{ display: 'flex', gap: designTokens.spacing03 }}>
                  <Form.Item name="verificationCode" noStyle rules={[{ required: true, message: '请输入验证码' }]}>
                    <Input
                      placeholder="请输入验证码"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                  </Form.Item>
                  <Form.Item shouldUpdate noStyle>
                    {() => (
                      <Button
                        disabled={codeCountdown > 0}
                        loading={codeSending}
                        onClick={() => onRegisterSendCode(registerInfo.adminPhone)}
                        style={{
                          ...codeButtonStyle,
                          color: codeCountdown > 0 ? 'rgba(0, 0, 0, 0.45)' : '#0078d4',
                        }}
                      >
                        {codeCountdown > 0 ? `${codeCountdown}s` : '重新获取'}
                      </Button>
                    )}
                  </Form.Item>
                </div>
              </Form.Item>
              <Form.Item
                name="adminPassword"
                rules={[
                  { required: true, message: '请设置密码' },
                  { min: 6, message: '密码至少6个字符' },
                ]}
                style={{ marginBottom: designTokens.spacing05 }}
              >
                <Input
                  type="password"
                  placeholder="请设置密码"
                  style={inputStyle}
                />
              </Form.Item>
            </>
          )}

          {error && (
            <div
              style={{
                width: '100%',
                marginBottom: designTokens.spacing05,
                color: '#ff4d4f',
                fontSize: 14,
                textAlign: 'center',
                animation: 'shake 0.3s ease-in-out',
              }}
            >
              {error}
            </div>
          )}

          <Form.Item style={{ marginBottom: designTokens.spacing05 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={registerStep === 'info' ? codeSending : loading}
              block
              style={submitButtonStyle}
            >
              {registerStep === 'info' ? '获取验证码' : '注册'}
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center' }}>
            <span
              style={{
                fontSize: 13,
                color: 'rgba(0, 0, 0, 0.55)',
                cursor: 'pointer',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#0078d4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'rgba(0, 0, 0, 0.55)'; }}
              onClick={() => { setLoginMode('password'); setRegisterStep('info'); setRegisterInfo({ name: '', industryId: '', adminPhone: '', adminRealName: '' }); setError(''); }}
            >
              返回登录
            </span>
          </div>
        </Form>
        )}
      </div>

      {/* card-foot · 注册账号入口（仅密码模式呈现，与 prototype 一致） */}
      {loginMode === 'password' && (
        <p className="signup-tip">
          还没有账号？
          <button
            type="button"
            className="signup-link"
            onClick={() => {
              setLoginMode('register');
              setError('');
            }}
          >
            注册账号
          </button>
        </p>
      )}

    </div>
  );
}
