/**
 * Events Schema 汇总导出（事件 Schema 统一入口）
 */

export {
  WORKFLOW_EVENTS,
  WorkflowEventPayloadSchema,
  type WorkflowEventType,
  type WorkflowEventPayload,
} from './workflow-event.schema';

export {
  BIZ_EVENTS,
  BizModuleEnum,
  BizEventPayloadSchema,
  type BizModule,
  type BizEventType,
  type BizEventPayload,
} from './biz-event.schema';

export {
  LIFECYCLE_EVENTS,
  LifecycleTransitionPayloadSchema,
  type LifecycleEventType,
  type LifecycleTransitionPayload,
} from './lifecycle-transition.schema';
