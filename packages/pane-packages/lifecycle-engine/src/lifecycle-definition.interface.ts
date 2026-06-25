/**
 * Lifecycle SDK 后端专用接口定义。
 *
 * 前后端共享类型在 `@pane-mdg/shared/lifecycle` 中定义（LifecycleDefinition / StateConfig / TransitionDefinition / GateDefinition / GateType）。
 * 本文件仅定义后端执行链路（transition / gate execution / completion callback）所需的入参与结果结构。
 */
import type { LifecycleDefinition, GateDefinition } from '@pane-mdg/shared';

import type { Prisma } from '@prisma/client';

/** 状态转换执行入参（transition input） */
export interface TransitionInput {
  /** 生命周期定义（caller 注入，避免 Service 反查 Registry） */
  definition: LifecycleDefinition;
  /** 实体主键 */
  entityId: string;
  /** 触发标识（SUBMIT / APPROVE / SHIP ...） */
  trigger: string;
  /** 操作人 ID */
  operatorId: string;
  /** 租户 ID。可选，不传则从 TenantContextService 获取 */
  tenantId?: string;
  /** 业务变量（供 condition / variables 透传给 gate） */
  variables?: Record<string, unknown>;
  /** 可选的事务上下文，用于将状态转换纳入外部事务 */
  tx?: Prisma.TransactionClient;
}

/** 状态转换结果（transition result） */
export interface TransitionResult {
  success: boolean;
  fromStatus: string;
  toStatus: string;
  /** APPROVAL 等异步门控时返回 PENDING 标记 */
  pending?: boolean;
  flowInstanceId?: string;
  eventId: string;
}

/** 查询可用转换入参（query available transitions input） */
export interface QueryTransitionsInput {
  definition: LifecycleDefinition;
  entityId: string;
  currentStatus: string;
  operatorId: string;
}

/** 可用转换（返回给前端） */
export interface AvailableTransition {
  trigger: string;
  label: string;
  toStatus: string;
  gateType: string;
  requiresApproval: boolean;
}

/** 门控完成回调入参（gate completion input） */
export interface GateCompletionInput {
  entityType: string;
  entityId: string;
  tenantId: string;
  gateResult: 'APPROVED' | 'REJECTED';
  operatorId: string;
  comment?: string;
}

/** 门控执行上下文（gate execution context） */
export interface GateContext {
  definition: LifecycleDefinition;
  entityId: string;
  tenantId: string;
  operatorId: string;
  gate: GateDefinition;
  variables?: Record<string, unknown>;
}

/** 门控执行结果（gate execution result） */
export interface GateResult {
  /** PASSED = 直接通过；PENDING = 等待异步完成（如 APPROVAL / SYSTEM / TIMEOUT） */
  status: 'PASSED' | 'PENDING';
  flowInstanceId?: string;
}

/** 门控执行器接口（gate executor） */
export interface GateExecutor {
  execute(context: GateContext): Promise<GateResult>;
}
