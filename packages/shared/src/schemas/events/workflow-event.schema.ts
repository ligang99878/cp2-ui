/**
 * Workflow Event Payload Schema（工作流事件载荷 Schema）
 *
 * 对应后端 @contracts 中 WorkflowEventPayload 接口。
 * 用于事件发布时的运行时校验 + TypeScript 类型推断。
 */

import { z } from 'zod';

/**
 * 工作流事件常量（与 @contracts/workflow.provider.ts 保持一致）
 */
export const WORKFLOW_EVENTS = {
  /** 审批流程已启动 */
  APPROVAL_STARTED: 'workflow.approval.started',
  /** 单步审批完成 */
  APPROVAL_STEP_COMPLETED: 'workflow.approval.step-completed',
  /** 全流程审批通过 */
  APPROVAL_COMPLETED: 'workflow.approval.completed',
  /** 审批被驳回 */
  APPROVAL_REJECTED: 'workflow.approval.rejected',
} as const;

export type WorkflowEventType = (typeof WORKFLOW_EVENTS)[keyof typeof WORKFLOW_EVENTS];

/**
 * 审批事件载荷 Zod Schema
 */
export const WorkflowEventPayloadSchema = z.object({
  /** 租户 ID */
  tenantId: z.string().min(1),
  /** 流程实例 ID */
  instanceId: z.string().min(1),
  /** 流程编码 */
  flowCode: z.string().min(1),
  /** 业务类型 */
  businessType: z.string().min(1),
  /** 业务单据 ID */
  businessId: z.string().min(1),
  /** 操作类型（如 START / AUTO_COMPLETE / REJECT 等） */
  action: z.string().min(1),
  /** 操作人 ID */
  operatorId: z.string().min(1),
  /** 当前节点编码（可选） */
  nodeCode: z.string().optional(),
  /** 审批意见（可选） */
  comment: z.string().optional(),
});

/** 工作流事件载荷类型（由 Zod Schema 推断） */
export type WorkflowEventPayload = z.infer<typeof WorkflowEventPayloadSchema>;
