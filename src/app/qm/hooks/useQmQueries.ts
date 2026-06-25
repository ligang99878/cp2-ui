/**
 * useQmQueries — QM（Quality Management，质量管理）域 React Query hooks
 *
 * 经 services/qm 层调用后端 API；本 hook 仅承担 React Query 缓存编排。
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/hooks/query-keys';
import {
  createInspectionStandard,
  deleteInspectionStandard,
  fetchInspectionStandard,
  fetchInspectionStandards,
  activateInspectionStandard,
  discontinueInspectionStandard,
  createInspectionOrder,
  deleteInspectionOrder,
  fetchInspectionOrder,
  fetchInspectionOrders,
  startInspectionOrder,
  completeInspectionOrder,
  fetchInspectionResults,
  updateInspectionResult,
  createNonConformance,
  disposeNonConformance,
  closeNonConformance,
  fetchNonConformances,
  fetchNonConformance,
} from '@/services/qm';
import type {
  InspectionStandard,
  InspectionOrder,
  InspectionResult,
  NonConformance,
} from '@/services/qm';

export type { InspectionStandard, InspectionOrder, InspectionResult, NonConformance } from '@/services/qm';

// ── 检验标准 hooks ──────────────────────────────────────────────────

/** 检验标准列表 */
export function useInspectionStandardsQuery(params?: Record<string, unknown>) {
  return useQuery<{ data: InspectionStandard[]; total: number }>({
    queryKey: queryKeys.qm.inspectionStandards.list(params),
    queryFn: () => fetchInspectionStandards(params),
    staleTime: 10_000,
  });
}

/** 检验标准详情 */
export function useInspectionStandardDetailQuery(id: string | null | undefined) {
  return useQuery<InspectionStandard>({
    queryKey: queryKeys.qm.inspectionStandards.detail(id ?? ''),
    queryFn: () => fetchInspectionStandard(id ?? ''),
    enabled: !!id,
    staleTime: 10_000,
  });
}

/** 创建检验标准 */
export function useCreateInspectionStandardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<InspectionStandard>) => createInspectionStandard(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionStandards.all });
    },
  });
}

/** 启用标准 DRAFT → ACTIVE */
export function useActivateInspectionStandardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => activateInspectionStandard(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionStandards.all });
    },
  });
}

/** 停用标准 ACTIVE → DISCONTINUED */
export function useDiscontinueInspectionStandardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => discontinueInspectionStandard(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionStandards.all });
    },
  });
}

/** 删除检验标准 */
export function useDeleteInspectionStandardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteInspectionStandard(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionStandards.all });
    },
  });
}

// ── 检验单 hooks ──────────────────────────────────────────────────

/** 检验单列表 */
export function useInspectionOrdersQuery(params?: Record<string, unknown>) {
  return useQuery<{ data: InspectionOrder[]; total: number }>({
    queryKey: queryKeys.qm.inspectionOrders.list(params),
    queryFn: () => fetchInspectionOrders(params),
    staleTime: 10_000,
  });
}

/** 检验单详情 */
export function useInspectionOrderDetailQuery(id: string | null | undefined) {
  return useQuery<InspectionOrder>({
    queryKey: queryKeys.qm.inspectionOrders.detail(id ?? ''),
    queryFn: () => fetchInspectionOrder(id ?? ''),
    enabled: !!id,
    staleTime: 10_000,
  });
}

/** 创建检验单 */
export function useCreateInspectionOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<InspectionOrder>) => createInspectionOrder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionOrders.all });
    },
  });
}

/** 开始检验 PENDING → INSPECTING */
export function useStartInspectionOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => startInspectionOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionOrders.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionResults.all });
    },
  });
}

/** 完成检验 INSPECTING → COMPLETED */
export function useCompleteInspectionOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => completeInspectionOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionOrders.all });
    },
  });
}

/** 删除检验单 */
export function useDeleteInspectionOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteInspectionOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionOrders.all });
    },
  });
}

// ── 检验结果 hooks ──────────────────────────────────────────────────

/** 查询某个检验单的所有检验结果 */
export function useInspectionResultsQuery(orderId: string | null | undefined) {
  return useQuery<InspectionResult[]>({
    queryKey: queryKeys.qm.inspectionResults.byOrder(orderId ?? ''),
    queryFn: () => fetchInspectionResults(orderId ?? ''),
    enabled: !!orderId,
    staleTime: 10_000,
  });
}

/** 逐项填写检验结果 */
export function useUpdateInspectionResultMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<InspectionResult> }) =>
      updateInspectionResult(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionResults.all });
    },
  });
}

// ── 不合格处置 hooks ──────────────────────────────────────────────────

/** 不合格处置列表 */
export function useNonConformancesQuery(params?: Record<string, unknown>) {
  return useQuery<{ data: NonConformance[]; total: number }>({
    queryKey: queryKeys.qm.nonConformances.list(params),
    queryFn: () => fetchNonConformances(params),
    staleTime: 10_000,
  });
}

/** 不合格处置详情 */
export function useNonConformanceDetailQuery(id: string | null | undefined) {
  return useQuery<NonConformance>({
    queryKey: queryKeys.qm.nonConformances.detail(id ?? ''),
    queryFn: () => fetchNonConformance(id ?? ''),
    enabled: !!id,
    staleTime: 10_000,
  });
}

/** 创建不合格处置 */
export function useCreateNonConformanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<NonConformance>) => createNonConformance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.nonConformances.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.inspectionOrders.all });
    },
  });
}

/** 处置 PENDING → DISPOSED */
export function useDisposeNonConformanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<NonConformance> }) =>
      disposeNonConformance(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.nonConformances.all });
    },
  });
}

/** 关闭 DISPOSED → CLOSED */
export function useCloseNonConformanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => closeNonConformance(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.qm.nonConformances.all });
    },
  });
}
