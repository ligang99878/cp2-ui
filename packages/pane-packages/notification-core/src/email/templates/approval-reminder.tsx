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

/** 审批提醒邮件 Props */
export interface ApprovalReminderEmailProps {
  /** 收件人显示名（审批人） */
  approverName: string;
  /** 待审批主题（如「采购申请单 PR-2026-0001」） */
  subject: string;
  /** 申请人显示名 */
  requesterName: string;
  /** 摘要描述（一段简短说明，建议 < 200 字） */
  summary: string;
  /** 进入审批页的深链 */
  approvalLink: string;
  /** SLA 超期时间（ISO 8601），可选 —— 用于在邮件中显示「请在 X 前处理」 */
  dueAt?: string;
}

/**
 * 审批提醒邮件模板。
 *
 * 适用场景：审批流引擎触发的待办通知（首次提醒、SLA 临近提醒、超时升级等）。
 */
export function ApprovalReminderEmail({
  approverName,
  subject,
  requesterName,
  summary,
  approvalLink,
  dueAt,
}: ApprovalReminderEmailProps): React.ReactElement {
  return (
    <Html lang="zh-CN">
      <Head />
      <Preview>{`待审批：${subject}（来自 ${requesterName}）`}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Heading style={headingStyle}>有一项审批待你处理</Heading>
          <Text style={textStyle}>{approverName} 你好，</Text>
          <Text style={textStyle}>
            <strong>{requesterName}</strong> 提交了如下审批，请尽快处理：
          </Text>

          <Section style={cardStyle}>
            <Text style={cardTitleStyle}>{subject}</Text>
            <Text style={cardBodyStyle}>{summary}</Text>
            {dueAt ? (
              <Text style={cardMetaStyle}>
                请在 <strong>{formatDueAt(dueAt)}</strong> 前完成审批
              </Text>
            ) : null}
          </Section>

          <Section style={{ textAlign: 'center', margin: '24px 0' }}>
            <Button href={approvalLink} style={buttonStyle}>
              前往审批
            </Button>
          </Section>

          <Text style={hintStyle}>
            如按钮无法点击，请复制以下链接到浏览器地址栏：
          </Text>
          <Text style={linkFallbackStyle}>{approvalLink}</Text>

          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            本邮件由 Pane MDM 审批中心自动发送，请勿直接回复。
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const approvalReminderSubject = (
  props: ApprovalReminderEmailProps,
): string => `【Pane MDM 待审批】${props.subject}`;

/**
 * 把 ISO 时间格式化成「YYYY-MM-DD HH:mm」可读形式。
 * 不引入 dayjs/luxon —— 模板内尽量零外部依赖。
 */
function formatDueAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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

const cardStyle: React.CSSProperties = {
  backgroundColor: '#f9fafb',
  border: '1px solid #e5e7eb',
  borderRadius: '6px',
  padding: '16px',
  margin: '16px 0',
};

const cardTitleStyle: React.CSSProperties = {
  color: '#111827',
  fontSize: '15px',
  fontWeight: 600,
  margin: '0 0 8px 0',
};

const cardBodyStyle: React.CSSProperties = {
  color: '#4b5563',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '0 0 8px 0',
};

const cardMetaStyle: React.CSSProperties = {
  color: '#dc2626',
  fontSize: '12px',
  margin: 0,
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: '#f59e0b',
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
  color: '#f59e0b',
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
