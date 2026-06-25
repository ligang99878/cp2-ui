import { Module } from '@nestjs/common';
import { EmailService } from './email.service';

/**
 * EmailModule —— 邮件平台模块。
 *
 * 提供能力：
 *   - EmailService：渲染模板 + 入队 + 调用 Resend SDK
 *   - 开发降级：未配置 RESEND_API_KEY 时仅打印日志
 *
 * 依赖：
 *   - QueueModule（@pane/notification-core 内部模块）—— EmailService 入队需要
 *   - ConfigModule（全局已注册）—— EmailService 读取 RESEND_API_KEY / EMAIL_FROM
 *
 * 邮件 Job 的真实消费方位于 src/queue/processors/email.processor.ts，
 * 由 QueueModule 注册；EmailProcessor 注入 EmailService 完成 dispatch 调用。
 */
@Module({
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
