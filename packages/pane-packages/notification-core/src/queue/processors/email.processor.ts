import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { EmailService } from '../../email';
import { BaseJobProcessor } from '../base-job.processor';
import { IdempotencyService } from '../idempotency.service';
import { QUEUE_NAMES } from '../queue.constants';
import type { EmailJobData } from '../dto/base-job.dto';

/**
 * 邮件发送队列 Processor。
 *
 * 消费 email-queue 中的 Job，调用 EmailService.dispatch() 完成真实发送。
 *
 * 错误处理由 BaseJobProcessor 统一编排：
 *   - 失败时释放幂等锁、抛错让 BullMQ 触发重试（exponential backoff）
 *   - 累计失败 ≥ maxAttempts 后由 BullMQ 标记为 failed（DLQ），并打 ERROR 日志告警
 *
 * 开发降级：
 *   EmailService 内部判断 RESEND_API_KEY 是否配置；
 *   未配置时仅打印日志、不调外部 API，但 Job 仍走完整生命周期（便于本地联调）。
 */
@Processor(QUEUE_NAMES.EMAIL)
export class EmailProcessor extends BaseJobProcessor<EmailJobData> {
  protected readonly logger = new Logger(EmailProcessor.name);

  constructor(
    protected readonly idempotencyService: IdempotencyService,
    private readonly emailService: EmailService,
  ) {
    super();
  }

  protected async handleJob(job: Job<EmailJobData>): Promise<void> {
    const { tenantId, to, subject, body } = job.data;

    this.logger.log(
      `[tenant:${tenantId}] 处理邮件 Job → to=${to}, subject="${subject}"` +
        (this.emailService.isDegraded ? ' [DEGRADED]' : ''),
    );

    await this.emailService.dispatch({
      tenantId,
      to,
      subject,
      html: body,
    });
  }
}
