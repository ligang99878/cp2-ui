/**
 * 邮件平台模块对外导出口。
 */
export { EmailModule } from './email.module';
export { EmailService } from './email.service';
export type {
  SendTemplateOptions,
  RenderedEmail,
} from './email.service';
export {
  EMAIL_TEMPLATES,
  EMAIL_PROVIDER,
  ENV_RESEND_API_KEY,
  ENV_EMAIL_FROM,
  DEFAULT_EMAIL_FROM,
  type EmailTemplateName,
} from './email.constants';
export {
  TEMPLATE_REGISTRY,
  type TemplateName,
  type TemplatePropsMap,
  type PasswordResetEmailProps,
  type AccountVerificationEmailProps,
  type ApprovalReminderEmailProps,
} from './templates';
