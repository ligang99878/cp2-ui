import { SetMetadata } from '@nestjs/common';

/**
 * @QueueJob 装饰器 —— 标记 Processor 方法所关联的队列名和 Job 名。
 *
 * 用法：
 * ```typescript
 * @QueueJob(QUEUE_NAMES.EMAIL, 'send-welcome')
 * ```
 *
 * 主要作用：为运行时发现（discovery）和元数据注入提供基础。
 */
export const QUEUE_JOB_METADATA = Symbol('QUEUE_JOB_METADATA');

export interface QueueJobMetadata {
  queueName: string;
  jobName: string;
}

export const QueueJob = (queueName: string, jobName: string) =>
  SetMetadata(QUEUE_JOB_METADATA, { queueName, jobName } satisfies QueueJobMetadata);
