import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface ProductionOrderDetail {
  id: string;
  productionOrderId: string;
  skuId: string;
  skuName: string;
  skuShortName: string | null;
  bomId: string | null;
  categoryId: string | null;
  categoryName: string | null;
  orderType: string | null;
  shippingAddress: string | null;
  deliveryDate: string | null;
  shape: string | null;
  quantity: number;
  completedQty: number;
  scrapQty: number;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionOrder {
  id: string;
  tenantId: string;
  productionNo: string;
  orderId: string;
  status: string;
  priority: number;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  totalSkuCount: number;
  totalQty: number;
  totalPieceCount: number;
  totalAreaM2: number | null;
  brokenPieceCount: number;
  attachments: string[];
  customerName: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  daysUntilMustStart: number | null;
  details: ProductionOrderDetail[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductionOrderQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  sortField?: string;
  sortOrder?: string;
  forOptimization?: string;
}

export interface CreateProductionDetailInput {
  skuId: string;
  skuName: string;
  skuShortName?: string;
  bomId?: string;
  quantity: number;
  remark?: string;
}

export interface CreateProductionOrderInput {
  orderId: string;
  priority?: number;
  plannedStartDate?: string;
  plannedEndDate?: string;
  attachments?: string[];
  remark?: string;
  details: CreateProductionDetailInput[];
}

export interface UpdateProductionOrderInput {
  priority?: number;
  plannedStartDate?: string;
  plannedEndDate?: string;
  attachments?: string[];
  remark?: string;
}

export interface UpdateStatusInput {
  status: string;
  reason?: string;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'production-orders';

// ===================== Hooks =====================

/** 分页查询生产单列表 */
export function useProductionOrdersQuery(params: ProductionOrderQueryParams = {}) {
  return useQuery<PaginatedResponse<ProductionOrder>>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      const res = await apiClient.get('/production-orders', { params });
      return res.data;
    },
  });
}

/** 查询单个生产单详情 */
export function useProductionOrderQuery(id: string | undefined) {
  return useQuery<ProductionOrder>({
    queryKey: [QUERY_KEY, 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get(`/production-orders/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 创建生产单 */
export function useCreateProductionOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProductionOrderInput) => {
      const res = await apiClient.post('/production-orders', input);
      return res.data as ProductionOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新生产单 */
export function useUpdateProductionOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateProductionOrderInput & { id: string }) => {
      const res = await apiClient.patch(`/production-orders/${id}`, input);
      return res.data as ProductionOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新生产单状态 */
export function useUpdateProductionOrderStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateStatusInput & { id: string }) => {
      const res = await apiClient.patch(`/production-orders/${id}/status`, input);
      return res.data as ProductionOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除生产单 */
export function useDeleteProductionOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/production-orders/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除生产单 */
export function useBatchDeleteProductionOrdersMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/production-orders/batch-delete', { ids });
      return res.data as { deleted: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 重新计算生产单优先级 */
export function useRecalculatePrioritiesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post('/production-orders/recalculate-priorities');
      return res.data as { updated: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

// ===================== 作废相关 =====================

/** 作废影响预估 */
export interface ObsoleteImpactSummary {
  totalObsolete: number;
  completed: number;
  inProgress: number;
  pending: number;
}

/** 作废结果 */
export interface ObsoleteDetailResult {
  detailId: string;
  obsoleteRecords: string[];
  newQuantity: number;
  impactSummary: ObsoleteImpactSummary;
}

/** 单个明细作废 */
export function useObsoleteDetailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      detailId,
      newQuantity,
      reason,
    }: {
      orderId: string;
      detailId: string;
      newQuantity: number;
      reason?: string;
    }) => {
      const res = await apiClient.post(
        `/production-orders/${orderId}/details/${detailId}/obsolete`,
        { newQuantity, reason },
      );
      return res.data as ObsoleteDetailResult;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
      qc.invalidateQueries({ queryKey: ['production-records'] });
    },
  });
}

/** 批量作废多个明细 */
export function useObsoleteDetailBatchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      items,
      reason,
    }: {
      orderId: string;
      items: Array<{ detailId: string; newQuantity: number }>;
      reason?: string;
    }) => {
      const res = await apiClient.post(
        `/production-orders/${orderId}/details/obsolete-batch`,
        { items, reason },
      );
      return res.data as {
        results: ObsoleteDetailResult[];
        totalObsoleteRecords: number;
      };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
      qc.invalidateQueries({ queryKey: ['production-records'] });
    },
  });
}

/** 整单作废 */
export interface ObsoleteAllResult {
  orderId: string;
  obsoleteRecords: string[];
  impactSummary: {
    totalObsolete: number;
    byDetail: Array<{
      detailId: string;
      skuName: string;
      obsoleteRecords: number;
      completed: number;
      inProgress: number;
      pending: number;
    }>;
  };
}

export function useObsoleteAllMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      reason,
    }: {
      orderId: string;
      reason: string;
    }) => {
      const res = await apiClient.post(
        `/production-orders/${orderId}/obsolete-all`,
        { reason },
      );
      return res.data as ObsoleteAllResult;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
      qc.invalidateQueries({ queryKey: ['production-records'] });
    },
  });
}

// ===================== 片号搜索 API =====================

export interface ProductionRecordSearchResult {
  productionOrderId: string;
  [key: string]: unknown;
}

export async function searchProductionRecordByPiece(
  text: string,
): Promise<ProductionRecordSearchResult | null> {
  const res = await apiClient.get('/production-records', {
    params: { search: text, page: 1, pageSize: 1 },
  });
  const items = res.data?.items as ProductionRecordSearchResult[] | undefined;
  return items && items.length > 0 ? (items[0] ?? null) : null;
}
