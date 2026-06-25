import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { BaseJobProcessor } from '../base-job.processor';
import { IdempotencyService } from '../idempotency.service';
import { QUEUE_NAMES } from '../queue.constants';
import type { SyncJobData } from '../dto/base-job.dto';

/**
 * 跨系统同步队列 Processor（示例）。
 *
 * 仅含结构骨架，不含真实同步逻辑。
 */
@Processor(QUEUE_NAMES.SYNC)
export class SyncProcessor extends BaseJobProcessor<SyncJobData> {
  protected readonly logger = new Logger(SyncProcessor.name);

  constructor(
    protected readonly idempotencyService: IdempotencyService,
  ) {
    super();
  }

  protected async handleJob(job: Job<SyncJobData>): Promise<void> {
    const { targetSystem, tenantId, payload } = job.data;
    this.logger.log(
      '模拟跨系统同步',
      { tenantId, targetSystem, payloadKeys: Object.keys(payload) },
    );
    // 真实实现：调用目标系统 API → 确认同步结果 → 写入日志
  }
}
