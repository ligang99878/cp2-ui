import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { EngineModule } from '../engine/engine.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

/**
 * Tasks Module — 审批待办子模块
 *
 * 依赖 EngineModule 提供状态机推进能力（EngineService.handleApproval）。
 */
@Module({
  imports: [PrismaModule, EngineModule],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
