import { Module, Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { type Queue } from 'bullmq';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis';
import { QUEUE_NAMES, QUEUE_REGISTRY } from './queue.constants';
import { IdempotencyService } from './idempotency.service';
import { QueueService } from './queue.service';
import { EmailProcessor } from './processors/email.processor';
import { ExportProcessor } from './processors/export.processor';
import { SyncProcessor } from './processors/sync.processor';
import { BullBoardModule } from './bull-board.module';

/**
 * QueueModule —— BullMQ 异步任务队列平台模块。
 *
 * 设计要点：
 * 1. 复用全局 REDIS_CLIENT（ioredis 实例），不创建新连接
 * 2. 注册 4 个队列：email / export / sync / payment-completion
 * 3. 提供 QueueService 统一入口（含 Zod 校验 + 幂等性）
 * 4. 提供 IdempotencyService（Redis SET NX EX）
 * 5. 开发环境下启用 Bull-Board UI
 */
@Module({
  imports: [
    // ── BullMQ 全局配置：基于已有 ioredis 连接 duplicate 一份专用连接 ──
    // 注意：BullMQ 的 Worker 内部使用阻塞命令（BRPOPLPUSH 等），强制要求
    //       连接的 `maxRetriesPerRequest` 必须为 `null`；而业务侧 REDIS_CLIENT
    //       为了快速失败设置成 `3`，二者目标冲突。
    //       因此这里 duplicate 一份独立连接（共享同一 Redis 实例但参数不同），
    //       既满足 BullMQ 校验，又不影响其他消费者的重试策略。
    BullModule.forRootAsync({
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis) => ({
        connection: redis.duplicate({
          maxRetriesPerRequest: null,
        }),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: { count: 1000 },
          removeOnFail: false,
        },
      }),
    }),
    // ── 注册各队列 ──
    BullModule.registerQueue(
      { name: QUEUE_NAMES.EMAIL },
      { name: QUEUE_NAMES.EXPORT },
      { name: QUEUE_NAMES.SYNC },
      { name: QUEUE_NAMES.PAYMENT_COMPLETION },
    ),
    BullBoardModule,
  ],
  providers: [
    IdempotencyService,
    QueueService,
    // ── Processor 注册 ──
    EmailProcessor,
    ExportProcessor,
    SyncProcessor,
    // ── QueueRegistry：收集所有 Queue 实例供 QueueService / BullBoard 使用 ──
    {
      provide: QUEUE_REGISTRY,
      useFactory: (
        emailQueue: Queue,
        exportQueue: Queue,
        syncQueue: Queue,
        paymentCompletionQueue: Queue,
      ) => {
        const registry = new Map<string, Queue>();
        registry.set(QUEUE_NAMES.EMAIL, emailQueue);
        registry.set(QUEUE_NAMES.EXPORT, exportQueue);
        registry.set(QUEUE_NAMES.SYNC, syncQueue);
        registry.set(QUEUE_NAMES.PAYMENT_COMPLETION, paymentCompletionQueue);
        return registry;
      },
      inject: [
        `BullQueue_${QUEUE_NAMES.EMAIL}`,
        `BullQueue_${QUEUE_NAMES.EXPORT}`,
        `BullQueue_${QUEUE_NAMES.SYNC}`,
        `BullQueue_${QUEUE_NAMES.PAYMENT_COMPLETION}`,
      ],
    },
  ],
  exports: [QueueService, IdempotencyService, QUEUE_REGISTRY],
})
export class QueueModule implements OnModuleInit {
  private readonly logger = new Logger(QueueModule.name);

  constructor(
    @Inject(QUEUE_REGISTRY)
    private readonly queueRegistry: Map<string, Queue>,
  ) {}

  onModuleInit(): void {
    const queueNames = Array.from(this.queueRegistry.keys());
    this.logger.log('队列模块已初始化', { registeredQueues: queueNames });
  }
}
