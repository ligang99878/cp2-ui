import { Module, Logger, type OnModuleInit, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import type { Queue } from 'bullmq';
import { QUEUE_REGISTRY } from './queue.constants';

/**
 * Bull-Board 模块 —— 仅在 NODE_ENV=development 时启用。
 *
 * 提供 /admin/queues 路径查看 BullMQ 队列状态。
 * 此路径受 @Public() 标记跳过全局认证 Guard（通过中间件层注册，
 * 不走 NestJS 路由，因此不受全局 Guard 拦截）。
 */
@Module({})
export class BullBoardModule implements OnModuleInit {
  private readonly logger = new Logger(BullBoardModule.name);

  constructor(
    @Inject(QUEUE_REGISTRY)
    private readonly queueRegistry: Map<string, Queue>,
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    if (nodeEnv !== 'development') {
      this.logger.log('Bull-Board 仅在开发环境启用，当前环境跳过');
      return;
    }

    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath('/admin/queues');

    const queues = Array.from(this.queueRegistry.values()).map(
      (queue) => new BullMQAdapter(queue),
    );

    createBullBoard({
      queues,
      serverAdapter,
    });

    // 获取 Express 实例并挂载 bull-board 路由
    const app = this.httpAdapterHost.httpAdapter.getInstance();
    app.use('/admin/queues', serverAdapter.getRouter());

    this.logger.log('Bull-Board UI 已启用: /admin/queues');
  }
}
