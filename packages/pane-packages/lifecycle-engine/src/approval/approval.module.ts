import { Module } from '@nestjs/common';
import { WORKFLOW_PROVIDER } from '../contracts/workflow.provider';
import { WorkflowDataProvider } from './approval-data.provider';
import { DefinitionsModule } from './definitions/definitions.module';
import { EngineModule } from './engine/engine.module';
import { TasksModule } from './tasks/tasks.module';
import { HistoriesModule } from './histories/histories.module';

/**
 * Approval Module — 审批工作流平台模块（迁移自 WorkflowModule）
 * Approval workflow platform module — migrated from WorkflowModule under domains/workflow.
 *
 * 聚合 4 个子模块：
 *   - DefinitionsModule：流程定义 CRUD（含发布 / 克隆）
 *   - EngineModule：状态机引擎（无 HTTP，仅服务能力）
 *   - TasksModule：审批待办（我的待审批 / 我的已审批 / 我发起的）
 *   - HistoriesModule：审批历史（实例审计轨迹）
 *
 * 通过 WORKFLOW_PROVIDER Token 暴露 WorkflowProvider 给其他业务域使用，
 * 跨域契约位置（@contracts/workflow.provider）保持不变。
 */
@Module({
  imports: [
    // ── 状态机引擎（必须先注入，WorkflowDataProvider 依赖 EngineService） ──
    EngineModule,
    // ── 流程定义 CRUD ──
    DefinitionsModule,
    // ── 审批待办 ──
    TasksModule,
    // ── 审批历史 ──
    HistoriesModule,
  ],
  providers: [
    // 跨域契约 Provider 实现（WorkflowProvider）
    { provide: WORKFLOW_PROVIDER, useClass: WorkflowDataProvider },
  ],
  exports: [
    // 暴露给其他域注入使用
    WORKFLOW_PROVIDER,
  ],
})
export class ApprovalModule {}
