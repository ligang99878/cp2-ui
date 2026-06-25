import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

/** 优化方案查询参数 */
export interface SchemesQueryParams {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
}

/** 优化方案（来自API） */
export interface ApiOptimizationScheme {
  id: string;
  tenantId: string;
  schemeNumber: string;
  status: string;
  optimizationRate: number | null;
  totalArea: number | null;
  totalPieces: number | null;
  batchNumber: string | null;
  priority: number;
  isSelected: boolean;
  selectedAt: string | null;
  selectedBy: string | null;
  scheduledDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  calculationTime: string | null;
  results: unknown;
  description: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  _count?: {
    productionSheets: number;
  };
}

/** 分页响应 */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** 看板总体统计 */
export interface OverallStats {
  totalSchemes: number;
  completedSchemes: number;
  totalPieces: number;
  completedPieces: number;
  totalArea: number;
  completedArea: number;
  overallCompletionRate: number;
}

/** 汇总分布项 */
export interface DistributionItem {
  pieceCount: number;
  totalArea: number;
  [key: string]: unknown;
}

/** 订单件汇总响应 */
export interface OrderPieceSummaryResponse {
  materialDistribution: (DistributionItem & { materialName: string })[];
  deliveryDistribution: (DistributionItem & { weekStart: string })[];
  processDistribution: (DistributionItem & { processName: string })[];
}

// ===================== 优化方案管理 Hooks =====================

/** 查询优化方案列表（生产管理视角，支持完整筛选） */
export function useProductionSchemesQuery(params?: SchemesQueryParams) {
  return useQuery({
    queryKey: ['optimization-schemes', params],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<ApiOptimizationScheme>>(
          '/optimization/schemes',
          { params },
        )
        .then((r) => r.data),
  });
}

/** 查询优化方案详情 */
export function useProductionSchemeQuery(id: string | null) {
  return useQuery({
    queryKey: ['optimization-schemes', id],
    queryFn: () =>
      apiClient
        .get(`/optimization/schemes/${id}`)
        .then((r) => r.data),
    enabled: !!id,
  });
}

/** 更新优化方案状态 */
export function useUpdateSchemeStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: string; reason?: string } }) =>
      apiClient.patch(`/optimization/schemes/${id}/status`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['optimization-schemes'] });
    },
  });
}

// ===================== 订单进度 Hooks =====================

/** 订单进度查询参数 */
export interface OrderProgressQueryParams {
  page?: number;
  pageSize?: number;
  orderId?: string;
  deliveryDateStart?: string;
  deliveryDateEnd?: string;
  pieceStatus?: string;
  search?: string;
}

/** 订单进度列表项 - 成品项概要 */
export interface OrderProductSummary {
  orderProductId: string;
  pieceCount: number;
  completedCount: number;
}

/** 订单进度列表项 */
export interface OrderProgressItem {
  orderId: string;
  totalPieces: number;
  completedPieces: number;
  inProgressPieces: number;
  defectPieces: number;
  completionRate: number;
  earliestDeliveryDate: string | null;
  latestDeliveryDate: string | null;
  deliveryRisk: 'green' | 'yellow' | 'red';
  productItems: OrderProductSummary[];
}

/** 工序进度项 */
export interface ProcessProgressItem {
  processId: string;
  processName: string;
  processSequence: number;
  totalPieces: number;
  completedPieces: number;
  inProgressPieces: number;
}

/** 成品项工序进度 */
export interface ProductProgressItem {
  orderProductId: string;
  totalPieces: number;
  completedPieces: number;
  processProgress: ProcessProgressItem[];
}

/** 缺陷记录项 */
export interface DefectItem {
  pieceNo: string;
  defectType: string;
  processName: string;
  handleMethod: string;
  createdAt: string;
}

/** 订单详情响应 */
export interface OrderProgressDetailResponse {
  orderId: string;
  totalPieces: number;
  completedPieces: number;
  productProgress: ProductProgressItem[];
  defects: DefectItem[];
}

/** 工序时间线项 */
export interface ProcessTimelineItem {
  processId: string;
  processName: string;
  processSequence: number;
  flowStatus: string;
  enteredAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  operatorName: string | null;
  deviceName: string | null;
  defects: { defectType: string; defectName: string; handleMethod: string }[];
}

/** 单件时间线响应 */
export interface PieceTimelineResponse {
  piece: {
    id: string;
    pieceNo: string;
    pieceStatus: string;
    orderId: string;
    orderProductId: string;
    sizeMmExternal: string | null;
    sizeMmInternal: string | null;
    deliveryDate: string | null;
    productionCompletedAt: string | null;
    currentProcessName: string | null;
  };
  processTimeline: ProcessTimelineItem[];
}

/** 查询订单进度列表 */
export function useOrderProgressListQuery(params?: OrderProgressQueryParams) {
  return useQuery({
    queryKey: ['order-progress', params],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<OrderProgressItem>>('/order-progress', { params })
        .then((r) => r.data),
  });
}

/** 查询订单进度详情 */
export function useOrderProgressDetailQuery(orderId: string | null) {
  return useQuery({
    queryKey: ['order-progress', 'detail', orderId],
    queryFn: () =>
      apiClient
        .get<OrderProgressDetailResponse>(`/order-progress/${orderId}`)
        .then((r) => r.data),
    enabled: !!orderId,
  });
}

/** 查询单件工序时间线 */
export function useOrderPieceTimelineQuery(pieceId: string | null) {
  return useQuery({
    queryKey: ['order-progress', 'piece', pieceId],
    queryFn: () =>
      apiClient
        .get<PieceTimelineResponse>(`/order-progress/piece/${pieceId}`)
        .then((r) => r.data),
    enabled: !!pieceId,
  });
}

// ===================== 订单件汇总 Hooks =====================

/** 获取订单件汇总数据 */
export function useOrderPieceSummary() {
  return useQuery({
    queryKey: ['order-pieces', 'summary'],
    queryFn: () =>
      apiClient
        .get<OrderPieceSummaryResponse>('/order-pieces/summary')
        .then((r) => r.data),
  });
}
