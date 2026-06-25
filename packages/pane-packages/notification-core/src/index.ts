/**
 * @pane/notification-core —— 通知中心平台核心包统一入口。
 *
 * 公共 API：
 *   - NotificationCoreModule（聚合 EmailModule + SmsModule + QueueModule）
 *   - 三大子模块各自独立导出（按需引入）
 *   - REDIS_CLIENT DI token（apps/server 的 redis.constants.ts 应 re-export 此 Symbol）
 *   - SMS_PROVIDER + SmsProvider 契约（apps/server 的 contracts/sms.provider.ts 应 re-export）
 *   - QUEUE_NAMES、QUEUE_REGISTRY、IdempotencyService、QueueService、BaseJobData...
 *   - EmailService、SendTemplateOptions、TEMPLATE_REGISTRY 等邮件 API
 */
export { NotificationCoreModule } from './notification-core.module';

// ── Redis DI token（跨包 Symbol identity 单一来源） ──
export { REDIS_CLIENT } from './redis';

// ── 邮件子模块 ──
export {
  EmailModule,
  EmailService,
  EMAIL_TEMPLATES,
  EMAIL_PROVIDER,
  ENV_RESEND_API_KEY,
  ENV_EMAIL_FROM,
  DEFAULT_EMAIL_FROM,
  TEMPLATE_REGISTRY,
} from './email';
export type {
  EmailTemplateName,
  TemplateName,
  TemplatePropsMap,
  SendTemplateOptions,
  RenderedEmail,
  PasswordResetEmailProps,
  AccountVerificationEmailProps,
  ApprovalReminderEmailProps,
} from './email';

// ── 短信子模块 ──
export {
  SmsModule,
  BaseSmsProvider,
  AliyunSmsProvider,
  ConsoleSmsProvider,
  SMS_PROVIDER,
} from './sms';
export type { SmsProvider } from './sms';

// ── 队列子模块 ──
export {
  QueueModule,
  QueueService,
  IdempotencyService,
  BaseJobProcessor,
  QUEUE_NAMES,
  QUEUE_REGISTRY,
  QueueJob,
  QUEUE_JOB_METADATA,
  baseJobDataSchema,
  emailJobDataSchema,
  exportJobDataSchema,
  syncJobDataSchema,
} from './queue';
export type {
  QueueName,
  BaseJobData,
  EmailJobData,
  ExportJobData,
  SyncJobData,
  QueueJobMetadata,
} from './queue';
