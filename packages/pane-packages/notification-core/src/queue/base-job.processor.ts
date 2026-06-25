import type { Logger } from '@nestjs/common';
import { WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import type { BaseJobData } from './dto/base-job.dto';
import type { IdempotencyService } from './idempotency.service';

/**
 * Job 处理基类 —— 所有业务 Processor 继承此类。
 *
 * 职责：
 * 1. 幂等性检查（通过 IdempotencyService）
 * 2. 多租户上下文日志
 * 3. 失败 > maxAttempts 次后自动标记为 DLQ 并告警
 */
export abstract class BaseJobProcessor<
  T extends BaseJobData = BaseJobData,
> extends WorkerHost {
  protected abstract readonly logger: Logger;
  protected abstract readonly idempotencyService: IdempotencyService;

  /** 幂等锁 TTL（秒），子类可覆盖 */
  protected idempotencyTtlSeconds = 86400; // 默认 24 小时

  /** 最大重试次数，超过视为 DLQ */
  protected maxAttempts = 3;

  /**
   * BullMQ WorkerHost 入口 —— 框架调用此方法处理 Job。
   */
  async process(job: Job<T>): Promise<void> {
    const { tenantId, idempotencyKey, userId } = job.data;

    this.logger.log(
      '开始处理 Job',
      { tenantId, jobId: job.id, idempotencyKey, userId: userId ?? 'system' },
    );

    // ── 幂等性检查 ──
    const isFirstExecution = await this.idempotencyService.checkAndLock(
      idempotencyKey,
      this.idempotencyTtlSeconds,
    );

    if (!isFirstExecution) {
      this.logger.warn(
        '幂等键重复，跳过执行',
        { tenantId, jobId: job.id, idempotencyKey },
      );
      return;
    }

    try {
      await this.handleJob(job);
      this.logger.log(
        'Job 处理完成',
        { tenantId, jobId: job.id },
      );
    } catch (error) {
      // 释放幂等锁 —— 允许重试时重新执行
      await this.idempotencyService.release(idempotencyKey);

      const attemptsMade = job.attemptsMade + 1; // 当前失败计入
      if (attemptsMade >= this.maxAttempts) {
        this.logger.error(
          `[DLQ][tenant:${tenantId}] Job ${job.id} 失败 ${attemptsMade} 次，已转入死信队列。` +
            ` Error: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error.stack : undefined,
        );
      } else {
        this.logger.warn(
          `[tenant:${tenantId}] Job ${job.id} 第 ${attemptsMade} 次失败，等待重试。` +
            ` Error: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      throw error; // 重新抛出让 BullMQ 控制重试逻辑
    }
  }

  /**
   * 子类实现的实际业务逻辑。
   */
  protected abstract handleJob(job: Job<T>): Promise<void>;
}
