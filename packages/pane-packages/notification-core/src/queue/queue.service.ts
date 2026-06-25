import { Inject, Injectable, Logger } from '@nestjs/common';
import { type Queue } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import { type z } from 'zod';
import { typedResult } from '@pane/server-core';
import { baseJobDataSchema, type BaseJobData } from './dto/base-job.dto';
import { IdempotencyService } from './idempotency.service';
import { QUEUE_REGISTRY } from './queue.constants';

/**
 * 队列操作抽象服务 —— 提供统一的 Job 提交入口。
 *
 * 职责：
 * - Zod schema 校验 Job data（tenantId、idempotencyKey 必填）
 * - 幂等性预检查（提交前检测重复）
 * - 统一的 Job Options 默认值（重试策略、DLQ 配置）
 */
@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(
    private readonly idempotencyService: IdempotencyService,
    @Inject(QUEUE_REGISTRY)
    private readonly queueRegistry: Map<string, Queue>,
  ) {}

  /**
   * 提交 Job 到指定队列。
   *
   * @param queueName - 队列名称（如 'email-queue'）
   * @param jobName - Job 名称（业务标识）
   * @param data - Job 数据（必须包含 tenantId + idempotencyKey）
   * @param schema - 可选的 Zod schema 做更细粒度校验
   * @param options - BullMQ JobsOptions 覆盖默认值
   * @returns Job ID 或 null（幂等重复时跳过）
   */
  async addJob<T extends BaseJobData>(
    queueName: string,
    jobName: string,
    data: T,
    schema?: z.ZodSchema<T>,
    options?: Partial<JobsOptions>,
  ): Promise<string | null> {
    // ── 1. 校验 Job data ──
    const validationSchema = schema ?? baseJobDataSchema;
    const parseResult = validationSchema.safeParse(data);

    if (!parseResult.success) {
      const errorMsg = parseResult.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      this.logger.error('Job data 校验失败', { queueName, errors: errorMsg });
      throw new Error(`Job data 校验失败: ${errorMsg}`);
    }

    // ── 2. 幂等性预检查 ──
    const isNew = await this.idempotencyService.checkAndLock(
      data.idempotencyKey,
      86400, // 24 小时默认 TTL
    );

    if (!isNew) {
      this.logger.warn(
        '幂等键重复，拒绝入队',
        { tenantId: data.tenantId, idempotencyKey: data.idempotencyKey },
      );
      return null;
    }

    // ── 3. 获取队列实例 ──
    const queue = this.queueRegistry.get(queueName);
    if (!queue) {
      // 释放刚才加的幂等锁
      await this.idempotencyService.release(data.idempotencyKey);
      throw new Error(`队列 "${queueName}" 未注册`);
    }

    // ── 4. 提交 Job（含默认重试策略） ──
    const defaultOptions: JobsOptions = {
      attempts: 3,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: { count: 1000 },
      removeOnFail: false, // 失败 Job 保留在队列中，便于 DLQ 查看
    };

    const job = await queue.add(jobName, data, {
      ...defaultOptions,
      ...options,
    });

    this.logger.log(
      'Job 已入队',
      { tenantId: data.tenantId, queueName, jobId: job.id, idempotencyKey: data.idempotencyKey },
    );

    return job.id ?? null;
  }

  /**
   * 获取 DLQ（死信）中的 Job 列表。
   * BullMQ 中失败超过 attempts 的 Job 状态为 'failed'。
   */
  async getDeadLetterJobs(
    queueName: string,
    start = 0,
    end = 50,
  ) {
    const queue = this.queueRegistry.get(queueName);
    if (!queue) {
      throw new Error(`队列 "${queueName}" 未注册`);
    }

    return queue.getFailed(start, end);
  }

  /**
   * 重试 DLQ 中的单个 Job。
   */
  async retryFailedJob(queueName: string, jobId: string): Promise<void> {
    const queue = this.queueRegistry.get(queueName);
    if (!queue) {
      throw new Error(`队列 "${queueName}" 未注册`);
    }

    const job = await queue.getJob(jobId);
    if (!job) {
      throw new Error(`Job "${jobId}" 不存在于队列 "${queueName}"`);
    }

    // 释放旧的幂等锁，允许重新执行
    const data = typedResult<BaseJobData>(job.data);
    await this.idempotencyService.release(data.idempotencyKey);

    await job.retry();
    this.logger.log(
      'DLQ Job 重试',
      { tenantId: data.tenantId, queueName, jobId },
    );
  }

  /**
   * 获取所有已注册队列名称。
   */
  getRegisteredQueues(): string[] {
    return Array.from(this.queueRegistry.keys());
  }
}
