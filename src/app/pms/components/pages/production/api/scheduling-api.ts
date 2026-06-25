/**
 * 排程执行 API Hooks（Scheduling API Hooks）
 *
 * 类型定义已提取至 scheduling-api-types.ts，此处通过 re-export 保持向后兼容。
 */

export * from './scheduling-api-types';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type {
  OrderPiecesQueryParams,
  ApiOrderPiece,
  ApiOrderPieceLayer,
  PaginatedResponse,
  RacksQueryParams,
  ApiRack,
  ApiOptimizationScheme,
  OrderPieceSummaryResponse,
  LabelDataRecord,
  SubmitSchemeParams,
  OptimizationResultResponse,
  WithdrawSchemeParams,
} from './scheduling-api-types';

import { apiClient } from '@/api-client';

/** 分页查询订单件列表 */
export function useOrderPiecesQuery(params: OrderPiecesQueryParams) {
  return useQuery({
    queryKey: ['order-pieces', params],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<ApiOrderPiece>>('order-pieces', { params })
        .then((r) => r.data),
  });
}

/** 获取订单件详情 */
export function useOrderPieceDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['order-pieces', id],
    queryFn: () =>
      apiClient
        .get<ApiOrderPiece>(`order-pieces/${id}`)
        .then((r) => r.data),
    enabled: !!id,
  });
}

/** 获取订单件层级信息 */
export function useOrderPieceLayersQuery(pieceId: string | null) {
  return useQuery({
    queryKey: ['order-pieces', pieceId, 'layers'],
    queryFn: () =>
      apiClient
        .get<ApiOrderPieceLayer[]>(`order-pieces/${pieceId}/layers`)
        .then((r) => r.data),
    enabled: !!pieceId,
  });
}

/** 获取订单件汇总数据 */
export function useOrderPieceSummary(params?: OrderPiecesQueryParams) {
  return useQuery({
    queryKey: ['order-pieces', 'summary', params],
    queryFn: () =>
      apiClient
        .get<OrderPieceSummaryResponse>('order-pieces/summary', { params })
        .then((r) => r.data),
  });
}

/** 批量选件 */
export function useSelectPiecesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { pieceIds: string[]; isRush?: boolean }) =>
      apiClient.post('order-pieces/select', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['order-pieces'] });
    },
  });
}

/** 推荐补充件 */
export function useSuggestSupplementQuery(params: {
  materialType: string;
  excludePieceIds?: string[];
  limit?: number;
}) {
  return useQuery({
    queryKey: ['order-pieces', 'suggest-supplement', params],
    queryFn: () =>
      apiClient
        .get<ApiOrderPiece[]>('order-pieces/suggest-supplement', { params })
        .then((r) => r.data),
    enabled: !!params.materialType,
  });
}

// ===================== 标签数据解析 =====================

/** 批量解析标签数据 */
export function useResolveLabelDataMutation() {
  return useMutation({
    mutationFn: (input: { pieceIds: string[] }) =>
      apiClient
        .post<LabelDataRecord[]>('order-pieces/label-data', input)
        .then((r) => r.data),
  });
}

// ===================== 架相关 Hooks =====================

/** 分页查询架列表 */
export function useRacksQuery(params: RacksQueryParams) {
  return useQuery({
    queryKey: ['racks', params],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<ApiRack>>('racks', { params })
        .then((r) => r.data),
  });
}

/** 获取架详情 */
export function useRackDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['racks', id],
    queryFn: () =>
      apiClient
        .get<ApiRack>(`racks/${id}`)
        .then((r) => r.data),
    enabled: !!id,
  });
}

/** 自动分架 */
export function useAutoRackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      pieceIds?: string[];
      factoryId?: string;
      workshopId?: string;
      maxPiecesPerRack?: number;
      maxAreaPerRack?: number;
    }) =>
      apiClient.post('racks/auto-rack', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['racks'] });
      qc.invalidateQueries({ queryKey: ['order-pieces'] });
    },
  });
}

/** 重新分架（回收未排产未作废的件 + 清理空架 + 按规则重新分架） */
export function useReRackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient.post('racks/re-rack').then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['racks'] });
      qc.invalidateQueries({ queryKey: ['order-pieces'] });
    },
  });
}

/** 选架 */
export function useSelectRacksMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { rackIds: string[] }) =>
      apiClient.post('racks/select', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['racks'] });
      qc.invalidateQueries({ queryKey: ['order-pieces'] });
    },
  });
}

/** 配架（补充件到架） */
export function useSupplementRacksMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      targetRackIds: string[];
      candidateRackIds?: string[];
      autoSelect?: boolean;
      limit?: number;
    }) =>
      apiClient.post('racks/supplement', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['racks'] });
    },
  });
}

// ===================== 优化相关 Hooks =====================

/** 创建优化方案 */
export function useCreateSchemeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      mode: string;
      pieceIds?: string[];
      rackIds?: string[];
      factoryId?: string;
      workshopId?: string;
      priorityStrategy?: unknown;
    }) =>
      apiClient
        .post<ApiOptimizationScheme>('optimization/schemes', data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['optimization-schemes'] });
    },
  });
}

/** 查询优化方案列表 */
export function useOptimizationSchemesQuery(params?: {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
}) {
  return useQuery({
    queryKey: ['optimization-schemes', params],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<ApiOptimizationScheme>>(
          'optimization/schemes',
          { params },
        )
        .then((r) => r.data),
  });
}

/** 查询优化方案详情（支持轮询） */
export function useOptimizationSchemeDetailQuery(
  id: string | null,
  options?: { polling?: boolean },
) {
  return useQuery({
    queryKey: ['optimization-schemes', id],
    queryFn: () =>
      apiClient
        .get(`optimization/schemes/${id}`)
        .then((r) => r.data),
    enabled: !!id,
    refetchInterval: options?.polling ? 3000 : false,
  });
}

/** 提交优化方案 */
export function useSubmitSchemeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schemeId, ...data }: SubmitSchemeParams) =>
      apiClient
        .post(`optimization/schemes/${schemeId}/submit`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['optimization-schemes'] });
    },
  });
}

// ===================== 优化结果 Hooks =====================

/** 查询优化方案结果（支持按方案ID过滤） */
export function useOptimizationResultsQuery(schemeId: string | null, solutionId?: string | null) {
  return useQuery<OptimizationResultResponse>({
    queryKey: ['optimization-results', schemeId, solutionId],
    queryFn: () =>
      apiClient
        .get<OptimizationResultResponse>(
          `optimization/schemes/${schemeId}/results`,
          { params: solutionId ? { solutionId } : undefined },
        )
        .then((r) => r.data),
    enabled: !!schemeId,
  });
}

/** 投产优化方案 */
export function useDispatchSchemeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (schemeId: string) =>
      apiClient
        .post(`optimization/schemes/${schemeId}/dispatch`)
        .then((r) => r.data),
    meta: { entityType: 'optimization-schemes', action: 'dispatched' },
    onSuccess: () => {
      // 刷新方案管理列表和相关的优化结果
      qc.refetchQueries({ queryKey: ['optimization-schemes'] });
      qc.refetchQueries({ queryKey: ['optimization-results'] });
      qc.refetchQueries({ queryKey: ['racks'] });
    },
  });
}

/** 删除优化方案（仅允许删除非已投产状态的方案） */
export function useDeleteSchemeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiClient
        .post('optimization/schemes/batch-delete', { ids })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['optimization-schemes'] });
    },
  });
}

/** 撤回优化方案 */
export function useWithdrawSchemeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schemeId, params }: { schemeId: string; params: WithdrawSchemeParams }) =>
      apiClient
        .post(`optimization/schemes/${schemeId}/withdraw`, params)
        .then((r) => r.data),
    meta: { entityType: 'optimization-schemes', action: 'withdrawn' },
    onSuccess: () => {
      // 刷新方案管理列表和生产记录
      qc.refetchQueries({ queryKey: ['optimization-schemes'] });
      qc.refetchQueries({ queryKey: ['production-records'] });
    },
  });
}
