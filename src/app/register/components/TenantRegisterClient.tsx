import { Space, designTokens, PaneCard } from '@pane/web-core';
import { Form, Input, Button, Typography, Result, App } from 'antd';
import Link from 'next/link';
import React, { useState, useCallback, useRef, useEffect } from 'react';

import styles from './TenantRegisterClient.module.css';

import { useSendVerificationCodeMutation, useRegisterTenantMutation } from '@/hooks/pages/useRegister';

const { Title, Text } = Typography;

interface RegisterFormValues {
  username: string;
  password: string;
  name: string;
  realName: string;
  phone: string;
  verificationCode: string;
  code?: string;
}

/** 租户注册页面（Client 交互组件）：短信验证 + 租户注册流程 */
export function TenantRegisterClient() {
  const [form] = Form.useForm<RegisterFormValues>();
  const [submitted, setSubmitted] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { message } = App.useApp();

  const sendCodeMutation = useSendVerificationCodeMutation();
  const registerMutation = useRegisterTenantMutation();

  // 倒计时清理
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  /** 发送短信验证码 */
  const handleSendCode = useCallback(async () => {
    // 先校验手机号字段
    try {
      await form.validateFields(['phone']);
    } catch {
      return;
    }

    const phone = form.getFieldValue('phone');
    sendCodeMutation.mutate(phone, {
      onSuccess: () => {
        message.success('验证码已发送');
        // 启动 60 秒倒计时
        setCountdown(60);
        timerRef.current = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              if (timerRef.current) clearInterval(timerRef.current);
              timerRef.current = null;
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      },
      onError: (err: unknown) => {
        const error = err instanceof Error ? err : new Error(String(err));
        let dataMsg: string | undefined;
        if (err && typeof err === 'object' && 'data' in err && err.data && typeof err.data === 'object') {
          const errData: Record<string, unknown> = Object.assign(err.data);
          if ('message' in errData) {
            dataMsg = typeof errData.message === 'string' ? errData.message : undefined;
          }
        }
        message.error(dataMsg || error.message || '验证码发送失败');
      },
    });
  }, [form, message, sendCodeMutation]);

  /** 提交注册 */
  const handleSubmit = useCallback(
    (values: RegisterFormValues) => {
      registerMutation.mutate(
        {
          name: values.name,
          adminPhone: values.phone,
          adminRealName: values.realName,
          verificationCode: values.verificationCode,
          code: values.code || undefined,
          adminPassword: values.password,
          adminUsername: values.username || undefined,
        },
        {
          onSuccess: () => setSubmitted(true),
          onError: (err: unknown) => {
            const error = err instanceof Error ? err : new Error(String(err));
            let dataMsg: string | undefined;
            if (err && typeof err === 'object' && 'data' in err && err.data && typeof err.data === 'object') {
              const errData: Record<string, unknown> = Object.assign(err.data);
              if ('message' in errData) {
                dataMsg = typeof errData.message === 'string' ? errData.message : undefined;
              }
            }
            message.error(dataMsg || error.message || '注册失败，请稍后重试');
          },
        },
      );
    },
    [message, registerMutation],
  );

  if (submitted) {
    return (
      <div style={containerStyle}>
        <PaneCard style={cardStyle}>
          <Result
            status="success"
            title="注册成功"
            subTitle="您的租户已激活，当前为 24 小时试用期。请使用注册时填写的用户名和密码登录系统。"
            extra={
              <Button type="primary" href="/dashboard">
                前往登录
              </Button>
            }
          />
        </PaneCard>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <PaneCard style={cardStyle}>
        <div style={{ textAlign: 'center', marginBottom: designTokens.spacing07 }}>
          <Title level={3} style={{ marginBottom: designTokens.spacing02 }}>租户注册</Title>
          <Text type="secondary">
            填写以下信息注册成为 MDM 平台租户，注册即开通 24 小时试用
          </Text>
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark="optional"
          size="large"
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, message: '用户名至少3个字符' },
              { max: 60, message: '最多60个字符' },
              { pattern: /^[A-Za-z0-9_-]+$/, message: '仅支持字母、数字、下划线和连字符' },
            ]}
          >
            <Input placeholder="用于登录系统的账号" autoComplete="username" />
          </Form.Item>

          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, message: '密码至少 8 位' },
              { max: 100, message: '最多 100 个字符' },
              { pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: '密码需同时包含字母与数字' },
            ]}
          >
            <Input.Password placeholder="至少 8 位，需含字母与数字" autoComplete="new-password" />
          </Form.Item>

          <Form.Item
            name="name"
            label="企业名称"
            rules={[
              { required: true, message: '请输入企业名称' },
              { max: 100, message: '最多100个字符' },
            ]}
          >
            <Input placeholder="请输入企业全称" />
          </Form.Item>

          <Form.Item
            name="realName"
            label="真实姓名"
            rules={[
              { required: true, message: '请输入真实姓名' },
              { max: 60, message: '最多60个字符' },
            ]}
          >
            <Input placeholder="请输入您的真实姓名" />
          </Form.Item>

          <Form.Item
            name="phone"
            label="手机号码"
            rules={[
              { required: true, message: '请输入手机号码' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
            ]}
          >
            <Input placeholder="请输入手机号码" />
          </Form.Item>

          <Form.Item
            name="verificationCode"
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
                onClick={handleSendCode}
                loading={sendCodeMutation.isPending}
                disabled={countdown > 0}
                className={styles.w130}
              >
                {countdown > 0 ? `${countdown}s 后重发` : '发送验证码'}
              </Button>
            </Space.Compact>
          </Form.Item>

          <Form.Item
            name="code"
            label="租户编码"
            tooltip="留空则由系统自动生成"
            rules={[
              { max: 60, message: '最多60个字符' },
              { pattern: /^[A-Za-z0-9_-]*$/, message: '仅支持字母、数字、下划线和连字符' },
            ]}
          >
            <Input placeholder="可选，留空自动生成" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: designTokens.spacing03 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={registerMutation.isPending}
              block
            >
              立即注册
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center', marginTop: designTokens.spacing05 }}>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeBody }}>
            已有账号？
            <Link href="/dashboard" style={{ marginLeft: designTokens.spacing02 }}>
              登录管理平台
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
