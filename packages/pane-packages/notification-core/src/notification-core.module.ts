import { Module } from '@nestjs/common';
import { EmailModule } from './email/email.module';
import { SmsModule } from './sms/sms.module';
import { QueueModule } from './queue/queue.module';

/**
 * NotificationCoreModule —— 通知中心平台核心模块（聚合）。
 *
 * 装配三大子模块：
 *   - EmailModule（邮件渲染 + 队列入队 + Resend SDK）
 *   - SmsModule  （短信发送，Strategy 模式：aliyun / console）
 *   - QueueModule（BullMQ 异步队列、幂等性、Bull-Board）
 *
 * 依赖前置（必须由宿主应用提供，否则模块装配失败）：
 *   - ConfigModule（全局，提供 ConfigService）
 *   - REDIS_CLIENT Provider（ioredis 实例，由宿主 RedisModule 注入；
 *     Symbol 来自 @pane/notification-core 的 redis-client.token）
 *
 * 业务侧只需 import NotificationCoreModule 即可获得全部三类能力。
 */
@Module({
  imports: [EmailModule, SmsModule, QueueModule],
  exports: [EmailModule, SmsModule, QueueModule],
})
export class NotificationCoreModule {}
