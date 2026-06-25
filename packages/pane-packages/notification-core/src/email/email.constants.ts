/**
 * 邮件模块常量集中定义。
 *
 * 注入令牌、环境变量键、默认值等统一收口，方便业务侧引用与测试 mock。
 */

/** EmailProvider（邮件渠道）注入令牌 —— 业务侧通过 Inject(EMAIL_PROVIDER) 消费 */
export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');

/** 环境变量键 —— Resend API Key（生产必填，开发可缺省降级） */
export const ENV_RESEND_API_KEY = 'RESEND_API_KEY';

/** 环境变量键 —— 默认发件人地址（如 "Pane MDM <noreply@pane.example>"） */
export const ENV_EMAIL_FROM = 'EMAIL_FROM';

/** 默认发件人 —— 当 EMAIL_FROM 未配置时的兜底值（仅开发/降级场景使用） */
export const DEFAULT_EMAIL_FROM = 'Pane MDM <noreply@pane.local>';

/**
 * 内置模板枚举 —— 与 templates/index.ts 的 TemplateName union 对齐。
 *
 * 新增模板必须同步更新此枚举与 TemplateRegistry。
 */
export const EMAIL_TEMPLATES = {
  PASSWORD_RESET: 'password-reset',
  ACCOUNT_VERIFICATION: 'account-verification',
  APPROVAL_REMINDER: 'approval-reminder',
} as const;

export type EmailTemplateName =
  (typeof EMAIL_TEMPLATES)[keyof typeof EMAIL_TEMPLATES];
