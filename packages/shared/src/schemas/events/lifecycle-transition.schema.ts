/**
 * Lifecycle Transition Payload Schema（生命周期流转事件载荷 Schema）
 *
 * 对应后端 platform/lifecycle/lifecycle.service.ts 中
 * LifecycleTransitionPayload 接口。
 * 生命周期状态机流转事件，用于跨域联动。
 */

import { z } from 'zod';

/**
 * 生命周期事件常量（与 LIFECYCLE_EVENTS 保持一致）
 */
export const LIFECYCLE_EVENTS = {
  /** 流转已完成 */
  TRANSITION_COMPLETED: 'lifecycle.transition.completed',
  /** 流转挂起（等待审批/条件） */
  TRANSITION_PENDING: 'lifecycle.transition.pending',
} as const;

export type LifecycleEventType = (typeof LIFECYCLE_EVENTS)[keyof typeof LIFECYCLE_EVENTS];

/**
 * 生命周期流转事件载荷 Zod Schema
 */
export const LifecycleTransitionPayloadSchema = z.object({
  /** 租户 ID */
  tenantId: z.string().min(1),
  /** 实体类型（如 Item / Bom 等，对应 Prisma Model 名） */
  entityType: z.string().min(1),
  /** 实体 ID */
  entityId: z.string().min(1),
  /** 触发动作（如 SUBMIT / APPROVED / REJECTED） */
  trigger: z.string().min(1),
  /** 源状态 */
  fromStatus: z.string().min(1),
  /** 目标状态 */
  toStatus: z.string().min(1),
  /** 操作人 ID */
  operatorId: z.string().min(1),
});

/** 生命周期流转事件载荷类型（由 Zod Schema 推断） */
export type LifecycleTransitionPayload = z.infer<typeof LifecycleTransitionPayloadSchema>;
