import { Space, designTokens, PaneCard } from '@pane/web-core';
import { Form, Input, Button, Typography, Result, App } from 'antd';
import Link from 'next/link';
import React, { useCallback } from 'react';

import styles from './ForgotPasswordClient.module.css';

import { useForgotPassword } from '@/hooks/pages/useForgotPassword';

const { Title, Text } = Typography;

interface PhoneFormValues {
  phone: string;
}

interface ResetFormValues {
  code: string;
  newPassword: string;
  confirmPassword: string;
}

/** 忘记密码页面（Client 交互组件）：手机号验证 + 重置密码多步流程 */
export function ForgotPasswordClient() {
  const [phoneForm] = Form.useForm<PhoneFormValues>();
  const [resetForm] = Form.useForm<ResetFormValues>();
  const { message } = App.useApp();

  const {
    step,
    setStep,
    countdown,
    phone,
    setPhone,
    sendCodeMutation,
    resetMutation,
    startCountdown,
  } = useForgotPassword();

  /** 发送验证码 */
  const handleSendCode = useCallback(
    (values: PhoneFormValues) => {
      sendCodeMutation.mutate(values.phone, {
        onSuccess: () => {
          setPhone(values.phone);
          setStep('reset');
          message.success('若手机号已注册，验证码已发送');
          startCountdown();
        },
        onError: (err: unknown) => {
          const error = err instanceof Error ? err : new Error(String(err));
          let dataMsg: string | undefined;
          if (err && typeof err === 'object' && 'data' in err) {
            const d = err.data;
            if (d && typeof d === 'object' && 'message' in d) {
              dataMsg = typeof d.message === 'string' ? d.message : undefined;
            }
          }
          message.error(dataMsg || error.message || '发送失败');
        },
      });
    },
    [sendCodeMutation, setPhone, setStep, message, startCountdown],
  );

  /** 重新发送验证码 */
  const handleResendCode = useCallback(() => {
    sendCodeMutation.mutate(phone, {
      onSuccess: () => {
        message.success('验证码已重新发送');
        startCountdown();
      },
      onError: (err: unknown) => {
        const error = err instanceof Error ? err : new Error(String(err));
        let dataMsg: string | undefined;
        if (err && typeof err === 'object' && 'data' in err) {
          const d = err.data;
          if (d && typeof d === 'object' && 'message' in d) {
            dataMsg = typeof d.message === 'string' ? d.message : undefined;
          }
        }
        message.error(dataMsg || error.message || '发送失败');
      },
    });
  }, [sendCodeMutation, phone, message, startCountdown]);

  /** 重置密码 */
  const handleReset = useCallback(
    (values: ResetFormValues) => {
      resetMutation.mutate(
        { phone, code: values.code, newPassword: values.newPassword },
        {
          onSuccess: () => {
            setStep('success');
            message.success('密码重置成功');
          },
          onError: (err: unknown) => {
            const error = err instanceof Error ? err : new Error(String(err));
            let dataMsg: string | undefined;
            if (err && typeof err === 'object' && 'data' in err) {
              const d = err.data;
              if (d && typeof d === 'object' && 'message' in d) {
                dataMsg = typeof d.message === 'string' ? d.message : undefined;
              }
            }
            message.error(dataMsg || error.message || '重置失败');
          },
        },
      );
    },
    [resetMutation, phone, setStep, message],
  );

  // 成功状态
  if (step === 'success') {
    return (
      <div style={containerStyle}>
        <PaneCard style={cardStyle}>
          <Result
            status="success"
            title="密码重置成功"
            subTitle="您的密码已成功重置，请使用新密码登录系统。"
            extra={
              <Button type="primary" href="/dashboard">
                返回登录
              </Button>
            }
          />
        </PaneCard>
      </div>
    );
  }

  // 步骤二：输入验证码 + 新密码
  if (step === 'reset') {
    return (
      <div style={containerStyle}>
        <PaneCard style={cardStyle}>
          <div style={{ textAlign: 'center', marginBottom: designTokens.spacing07 }}>
            <Title level={3} style={{ marginBottom: designTokens.spacing02 }}>重置密码</Title>
            <Text type="secondary">
              验证码已发送至 {phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')}
            </Text>
          </div>

          <Form
            form={resetForm}
            layout="vertical"
            onFinish={handleReset}
            requiredMark="optional"
            size="large"
          >
            <Form.Item
              name="code"
              label="短信验证码"
              rules={[
                { required: true, message: '请输入短信验证码' },
                { pattern: /^\d{6}$/, message: '验证码为6位数字' },
              ]}
            >
              <Space.Compact className={styles.w100}>
                <Input
                  placeholder="请输入6位验证码"
                  maxLength={6}
                  className={styles.flex1}
                />
                <Button
                  onClick={handleResendCode}
                  loading={sendCodeMutation.isPending}
                  disabled={countdown > 0}
                  className={styles.w130}
                >
                  {countdown > 0 ? `${countdown}s 后重发` : '重新发送'}
                </Button>
              </Space.Compact>
            </Form.Item>

            <Form.Item
              name="newPassword"
              label="新密码"
              rules={[
                { required: true, message: '请输入新密码' },
                { min: 6, message: '密码至少6个字符' },
                { max: 100, message: '最多100个字符' },
              ]}
            >
              <Input.Password placeholder="请输入新密码（至少6位）" autoComplete="new-password" />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              label="确认密码"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: '请确认新密码' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('两次输入的密码不一致'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="请再次输入新密码" autoComplete="new-password" />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, marginTop: designTokens.spacing03 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={resetMutation.isPending}
                block
              >
                重置密码
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center', marginTop: designTokens.spacing05 }}>
            <Button type="link" onClick={() => setStep('phone')}>
              返回上一步
            </Button>
          </div>
        </PaneCard>
      </div>
    );
  }

  // 步骤一：输入手机号
  return (
    <div style={containerStyle}>
      <PaneCard style={cardStyle}>
        <div style={{ textAlign: 'center', marginBottom: designTokens.spacing07 }}>
          <Title level={3} style={{ marginBottom: designTokens.spacing02 }}>忘记密码</Title>
          <Text type="secondary">
            请输入注册时使用的手机号，我们将发送验证码用于重置密码
          </Text>
        </div>

        <Form
          form={phoneForm}
          layout="vertical"
          onFinish={handleSendCode}
          requiredMark="optional"
          size="large"
        >
          <Form.Item
            name="phone"
            label="手机号码"
            rules={[
              { required: true, message: '请输入手机号码' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
            ]}
          >
            <Input placeholder="请输入注册时使用的手机号" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: designTokens.spacing03 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={sendCodeMutation.isPending}
              block
            >
              发送验证码
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center', marginTop: designTokens.spacing05 }}>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeBody }}>
            想起密码了？
            <Link href="/dashboard" style={{ marginLeft: designTokens.spacing02 }}>
              返回登录
            </Link>
          </Text>
        </div>
      </PaneCard>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  minHeight: '100vh',
  background: designTokens.layer01,
  padding: designTokens.spacing06,
};

const cardStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 480,
  borderRadius: 0,
};
