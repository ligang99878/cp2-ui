import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from '@pane/server-core';
import { EngineCrud } from './engine-crud.helper';
import { EngineService } from './engine.service';
import { ExpressionEvaluator } from '../common/expression-evaluator';
import { ApproverResolver } from '../common/approver-resolver';

/**
 * Engine Module — 状态机引擎子模块
 *
 * 不暴露 HTTP Controller；仅向其他子模块（Tasks / Definitions）和 WorkflowDataProvider
 * 提供状态机能力。
 *
 * 依赖（Dependencies）：
 *   - PrismaModule（@Global）：FlowInstance / FlowTask / FlowHistory 数据访问
 *   - EventEmitterModule：发布 WORKFLOW_EVENTS（已在 AppModule.forRoot 全局启用，此处导入仅作显式声明）
 */
@Module({
  imports: [PrismaModule, EventEmitterModule],
  providers: [EngineService, EngineCrud, ExpressionEvaluator, ApproverResolver],
  exports: [EngineService, ExpressionEvaluator, ApproverResolver],
})
export class EngineModule {}
