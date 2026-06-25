/**
 * useLifecycle — 生命周期 SDK 前端 Hooks
 *
 * 封装 Lifecycle SDK（生命周期软件开发包）的查询与变更操作。
 * 后端路由：/mdm/lifecycle/:entityType/:entityId/...
 *
 * 设计说明：
 * - 复用项目级 lifecycleClient（与 workflowClient 同构），自动注入鉴权 Header。
 * - Hook 命名遵循 ESLint 规则 `@mdm/require-query-hook-pattern`：use*Query / use*Mutation。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { extractApiData, extractApiList } from '@/api/api-utils';
import { LIFECYCLE_API, lifecycleClient } from '@/api/lifecycle.api';

// ── Types（与后端 Lifecycle SDK 对齐） ─────────────────────────────

/** 可执行的状态转换（available transition） */
export interface AvailableTransition {
  /** 触发标识（如 SUBMIT/APPROVE/SHIP） */
  trigger: string;
  /** 中文按钮文案 */
  label: string;
  /** 目标状态 */
  toStatus: string;
  /** 门控类型（OPERATOR/APPROVAL/AUTO/SYSTEM/TIMEOUT/CONDITION） */
  gateType: string;
  /** 是否需要审批 */
  requiresApproval: boolean;
}

/** 生命周期事件（lifecycle event，审计轨迹条目） */
export interface LifecycleEvent {
  id: string;
  entityType: string;
  entityId: string;
  trigger: string;
  fromStatus: string;
  toStatus: string;
  gate: string;
  operatorId: string | null;
  operatorName: string | null;
  comment: string | null;
  createdAt: string;
}

/** 转换执行结果（transition result） */
export interface TransitionResult {
  success: boolean;
  fromStatus: string;
  toStatus: string;
  /** 是否进入审批挂起状态（pending），若 true 则 flowInstanceId 必填 */
  pending?: boolean;
  flowInstanceId?: string;
  eventId: string;
}

// ── Query Hooks ───────────────────────────────────────────────────

/**
 * 查询实体当前可执行的操作列表（available transitions）。
 */
export function useAvailableTransitionsQuery(entityType: string, entityId: string | undefined) {
  return useQuery({
    queryKey: ['lifecycle', entityType, entityId, 'transitions'],
    queryFn: async () => {
      if (!entityId) return [];
      const res = await lifecycleClient.get(
        `${LIFECYCLE_API.entity(entityType, entityId)}/transitions`,
      );
      return extractApiList<AvailableTransition>(res);
    },
    enabled: !!entityId,
  });
}

/**
 * 执行状态转换 mutation（变更）。
 */
export function useTransitionMutation(entityType: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      entityId: string;
      trigger: string;
      variables?: Record<string, unknown>;
    }) => {
      const res = await lifecycleClient.post(
        `${LIFECYCLE_API.entity(entityType, params.entityId)}/transition`,
        { trigger: params.trigger, variables: params.variables },
      );
      return extractApiData<TransitionResult>(res);
    },
    onSuccess: (_data, variables) => {
      // 刷新该实体的可用操作（available transitions）与历史（history）
      queryClient.invalidateQueries({ queryKey: ['lifecycle', entityType, variables.entityId] });
    },
  });
}

/**
 * 查询状态变更历史（lifecycle history）。
 */
export function useLifecycleHistoryQuery(entityType: string, entityId: string | undefined) {
  return useQuery({
    queryKey: ['lifecycle', entityType, entityId, 'history'],
    queryFn: async () => {
      if (!entityId) return [];
      const res = await lifecycleClient.get(
        `${LIFECYCLE_API.entity(entityType, entityId)}/history`,
      );
      return extractApiList<LifecycleEvent>(res);
    },
    enabled: !!entityId,
  });
}
