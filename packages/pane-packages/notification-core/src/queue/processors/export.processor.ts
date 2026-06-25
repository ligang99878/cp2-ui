import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { BaseJobProcessor } from '../base-job.processor';
import { IdempotencyService } from '../idempotency.service';
import { QUEUE_NAMES } from '../queue.constants';
import type { ExportJobData } from '../dto/base-job.dto';

/**
 * 数据导出队列 Processor（示例）。
 *
 * 仅含结构骨架，不含真实导出逻辑。
 */
@Processor(QUEUE_NAMES.EXPORT)
export class ExportProcessor extends BaseJobProcessor<ExportJobData> {
  protected readonly logger = new Logger(ExportProcessor.name);

  constructor(
    protected readonly idempotencyService: IdempotencyService,
  ) {
    super();
  }

  protected async handleJob(job: Job<ExportJobData>): Promise<void> {
    const { exportType, tenantId, filters } = job.data;
    this.logger.log(
      '模拟数据导出',
      { tenantId, exportType, filters },
    );
    // 真实实现：查询数据 → 生成文件 → 上传 OSS → 通知用户
  }
}
