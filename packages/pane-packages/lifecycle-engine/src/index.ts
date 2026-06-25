/**
 * @pane/lifecycle-engine 包公共入口。
 *
 * Lifecycle SDK 提供：
 *   - 声明式状态机核心（LifecycleModule / LifecycleService / LifecycleRegistry）；
 *   - Gate 执行框架（OPERATOR / APPROVAL / AUTO / SYSTEM / TIMEOUT / CONDITION）；
 *   - 跨域 Workflow 契约（WORKFLOW_PROVIDER / WorkflowProvider / WORKFLOW_EVENTS / ...）；
 *   - 注册装饰器与 Feature Registrar 工厂供各业务域使用。
 */

// ── 状态机核心 ──────────────────────────────────────────────────
export { LifecycleModule } from './lifecycle.module';
export {
  LifecycleService,
  LIFECYCLE_EVENTS,
} from './lifecycle.service';
export type { LifecycleTransitionPayload } from './lifecycle.service';
export { LifecycleRegistry } from './lifecycle-registry';
export type {
  TransitionInput,
  TransitionResult,
  QueryTransitionsInput,
  AvailableTransition,
  GateCompletionInput,
  GateExecutor,
  GateContext,
  GateResult,
} from './lifecycle-definition.interface';

// ── 注册扩展点（装饰器 + Feature Registrar） ───────────────────
export {
  LifecycleDefinition,
  LIFECYCLE_DEFINITION_METADATA,
} from './lifecycle-definition.decorator';
export type {
  LifecycleDefinitionMetadata,
  LifecycleDefinitionProvider,
} from './lifecycle-definition.decorator';
export {
  createLifecycleFeatureRegistrar,
} from './lifecycle-feature.registrar';
export type { LifecycleFeatureRegistrar } from './lifecycle-feature.registrar';
export { LifecycleExplorer } from './lifecycle.explorer';
export { LifecycleWorkflowListener } from './lifecycle-workflow.listener';
export { LifecycleController } from './lifecycle.controller';

// ── 跨域 Workflow 契约（原 apps/server/src/contracts/workflow.provider.ts） ──
export {
  WORKFLOW_PROVIDER,
  WORKFLOW_EVENTS,
} from './contracts/workflow.provider';
export type {
  WorkflowProvider,
  StartApprovalParams,
  StartApprovalInput,
  StartApprovalResult,
  ApprovalStatusResult,
  WorkflowEventType,
  WorkflowEventPayload,
} from './contracts/workflow.provider';
