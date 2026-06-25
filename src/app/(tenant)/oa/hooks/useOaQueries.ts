/**
 * useOaQueries — OA 审批申请 React Query hooks
 *
 * 经 services/oa 层调用后端 API；本 hook 仅承担 React Query 缓存编排。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/hooks/query-keys';
import {
  cancelOaApplication,
  createOaApplication,
  deleteOaApplication,
  fetchFlowInstanceHistories,
  fetchOaApplication,
  fetchOaApplications,
  submitOaApplication,
  updateOaApplication,
} from '@/services/oa';
import type {
  CreateOaApplicationInput,
  FlowHistoryAction,
  FlowHistoryItem,
  OaApplication,
  OaApplicationStatus,
  OaApplicationType,
  OaApplicationsParams,
  UpdateOaApplicationInput,
} from '@/services/oa';

// 类型再导出，保持原对外 API 契约不变
export type {
  FlowHistoryAction,
  FlowHistoryItem,
  OaApplication,
  OaApplicationStatus,
  OaApplicationType,
  OaApplicationsParams,
} from '@/services/oa';

// ── 内部工具 ──────────────────────────────────────────────────────

/** 将查询参数转为 Record<string, unknown> 用于 queryKey */
function toQueryRecord(p: OaApplicationsParams): Record<string, unknown> {
  const q: Record<string, unknown> = {};
  if (p.applicationType !== undefined) q.applicationType = p.applicationType;
  if (p.status !== undefined) q.status = p.status;
  if (p.page !== undefined) q.page = p.page;
  if (p.pageSize !== undefined) q.pageSize = p.pageSize;
  return q;
}

// ── OA 申请单查询 ─────────────────────────────────────────────────

/** 我的 OA 申请列表 */
export function useOaApplicationsQuery(params?: OaApplicationsParams) {
  return useQuery<OaApplication[]>({
    queryKey: queryKeys.oa.applications.list(params ? toQueryRecord(params) : undefined),
    queryFn: () => fetchOaApplications(params),
    staleTime: 10_000,
  });
}

/** OA 申请单详情 */
export function useOaApplicationDetailQuery(id: string | null | undefined) {
  return useQuery<OaApplication>({
    queryKey: queryKeys.oa.applications.detail(id ?? ''),
    queryFn: () => fetchOaApplication(id ?? ''),
    enabled: !!id,
    staleTime: 10_000,
  });
}

/** 创建 OA 申请单（DRAFT 状态） */
export function useCreateOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateOaApplicationInput) => createOaApplication(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

/** 更新 OA 申请单（仅 DRAFT 状态可编辑） */
export function useUpdateOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateOaApplicationInput }) =>
      updateOaApplication(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

/** 提交 OA 申请单（DRAFT → PENDING，触发流程启动） */
export function useSubmitOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => submitOaApplication(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

/** 撤回 OA 申请单（PENDING → CANCELLED） */
export function useCancelOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelOaApplication(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

/** 删除 OA 申请单（仅 DRAFT 允许） */
export function useDeleteOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteOaApplication(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

// ── 审批历史 ───────────────────────────────────────────

/** 获取流程实例审批历史 */
export function useFlowInstanceHistoriesQuery(instanceId?: string | null) {
  return useQuery<FlowHistoryItem[]>({
    queryKey: queryKeys.oa.flowHistories.byInstance(instanceId ?? ''),
    queryFn: () => fetchFlowInstanceHistories(instanceId ?? ''),
    enabled: !!instanceId,
    staleTime: 10_000,
  });
}
