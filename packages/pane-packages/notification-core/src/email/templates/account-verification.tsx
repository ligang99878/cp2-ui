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

/** 账户验证邮件 Props */
export interface AccountVerificationEmailProps {
  /** 收件人显示名 */
  userName: string;
  /** 验证链接（含一次性 token） */
  verificationLink: string;
  /** 链接有效期（小时），默认 24 小时 */
  expiresInHours?: number;
}

/**
 * 账户验证邮件模板（新用户注册后激活）。
 */
export function AccountVerificationEmail({
  userName,
  verificationLink,
  expiresInHours = 24,
}: AccountVerificationEmailProps): React.ReactElement {
  return (
    <Html lang="zh-CN">
      <Head />
      <Preview>欢迎加入 Pane MDM —— 请验证你的邮箱以激活账号</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Heading style={headingStyle}>欢迎加入 Pane MDM</Heading>
          <Text style={textStyle}>{userName} 你好，</Text>
          <Text style={textStyle}>
            感谢注册。请点击下方按钮验证你的邮箱地址，完成账号激活：
          </Text>
          <Section style={{ textAlign: 'center', margin: '32px 0' }}>
            <Button href={verificationLink} style={buttonStyle}>
              验证邮箱
            </Button>
          </Section>
          <Text style={textStyle}>
            该链接将在 <strong>{expiresInHours} 小时</strong> 后失效。
          </Text>
          <Text style={hintStyle}>
            如按钮无法点击，请复制以下链接到浏览器地址栏：
          </Text>
          <Text style={linkFallbackStyle}>{verificationLink}</Text>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            若你没有注册过本系统，请忽略此邮件。
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const accountVerificationSubject = (): string =>
  '【Pane MDM】请验证你的邮箱';

// ── 内联样式 ──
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
  backgroundColor: '#16a34a',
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
  color: '#16a34a',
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
