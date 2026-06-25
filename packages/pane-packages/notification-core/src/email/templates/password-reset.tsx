import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';

/** 密码重置邮件 Props —— 仅承载渲染所需的业务数据 */
export interface PasswordResetEmailProps {
  /** 收件人显示名（用于问候语） */
  userName: string;
  /** 重置链接（含一次性 token，由业务侧生成） */
  resetLink: string;
  /** 链接有效期（分钟），默认 30 分钟 */
  expiresInMinutes?: number;
}

/**
 * 密码重置邮件模板（React Email 组件化）。
 *
 * 渲染时通过 @react-email/components 的 render() 转为内联样式 HTML。
 */
export function PasswordResetEmail({
  userName,
  resetLink,
  expiresInMinutes = 30,
}: PasswordResetEmailProps): React.ReactElement {
  return (
    <Html lang="zh-CN">
      <Head />
      <Preview>{`请在 ${expiresInMinutes} 分钟内完成密码重置`}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Heading style={headingStyle}>密码重置请求</Heading>
          <Text style={textStyle}>{userName} 你好，</Text>
          <Text style={textStyle}>
            我们收到了你的密码重置请求。请点击下方按钮完成重置：
          </Text>
          <Section style={{ textAlign: 'center', margin: '32px 0' }}>
            <Button href={resetLink} style={buttonStyle}>
              重置密码
            </Button>
          </Section>
          <Text style={textStyle}>
            该链接将在 <strong>{expiresInMinutes} 分钟</strong> 后失效。
          </Text>
          <Text style={hintStyle}>
            如按钮无法点击，请复制以下链接到浏览器地址栏：
          </Text>
          <Text style={linkFallbackStyle}>{resetLink}</Text>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            若非你本人操作，请忽略此邮件，你的账号仍然安全。
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

/** 主题生成器 —— 与模板组件解耦，方便业务侧覆盖 */
export const passwordResetSubject = (): string =>
  '【Pane MDM】密码重置请求';

// ── 内联样式（React Email 仅支持 inline style，不支持 className） ──
const bodyStyle: React.CSSProperties = {
  backgroundColor: '#f6f9fc',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  margin: 0,
  padding: 0,
};

const containerStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  border: '1px solid #e6ebf1',
  borderRadius: '8px',
  margin: '40px auto',
  padding: '32px',
  maxWidth: '560px',
};

const headingStyle: React.CSSProperties = {
  color: '#1f2937',
  fontSize: '22px',
  fontWeight: 600,
  margin: '0 0 16px 0',
};

const textStyle: React.CSSProperties = {
  color: '#374151',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '8px 0',
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: '#2563eb',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 600,
  padding: '12px 28px',
  borderRadius: '6px',
  textDecoration: 'none',
  display: 'inline-block',
};

const hintStyle: React.CSSProperties = {
  color: '#6b7280',
  fontSize: '12px',
  margin: '16px 0 4px 0',
};

const linkFallbackStyle: React.CSSProperties = {
  color: '#2563eb',
  fontSize: '12px',
  wordBreak: 'break-all',
  margin: '0 0 16px 0',
};

const hrStyle: React.CSSProperties = {
  borderColor: '#e6ebf1',
  margin: '24px 0',
};

const footerStyle: React.CSSProperties = {
  color: '#9ca3af',
  fontSize: '12px',
  lineHeight: '18px',
  margin: 0,
};
