import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface ProductionRecord {
  id: string;
  tenantId: string;
  productionOrderId: string;
  productionDetailId: string;
  productionBomId: string;
  pieceNo: string;
  schedulingStatus: string;
  processStatus: string;
  lifecycleStatus: string;
  currentTechniqueSeq: number;
  currentTechniqueId: string | null;
  currentTechniqueName: string | null;
  currentTechniqueShortName: string | null;
  currentProcessName: string | null;
  currentProcessShortName: string | null;
  productionParams: Record<string, unknown>;
  layerIndex: number;
  parentRecordId: string | null;
  rackId: string | null;
  rackSlotNo: number | null;
  setPieceId: string | null;
  replacementForPieceId: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  // 后端 getInclude() 返回的关联字段
  children?: ProductionRecord[];
  damageRecords?: unknown[];
  productionBom?: {
    id: string;
    skuName: string;
    materialName: string | null;
    materialId: string | null;
    layerIndex: number;
    processRoute: string | null;
  } | null;
  // 工序执行统计（新增）
  executionStats?: {
    total: number;
    completed: number;
    inProgress: number;
    pending: number;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductionRecordQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  schedulingStatus?: string;
  processStatus?: string;
  lifecycleStatus?: string;
  productionOrderId?: string;
  productionDetailId?: string;
  sortField?: string;
  sortOrder?: string;
  forOptimization?: string;
  createdAtStart?: string;
  createdAtEnd?: string;
  schemeId?: string; // 按优化方案筛选
}

export interface CreateProductionRecordInput {
  productionOrderId: string;
  productionDetailId: string;
  productionBomId: string;
  currentTechniqueSeq?: number;
  currentTechniqueId?: string;
  currentTechniqueName?: string;
  currentTechniqueShortName?: string;
  currentProcessName?: string;
  currentProcessShortName?: string;
  productionParams?: Record<string, unknown>;
  layerIndex?: number;
  parentRecordId?: string;
  remark?: string;
}

export interface UpdateStatusInput {
  dimension: 'scheduling' | 'process' | 'lifecycle';
  status: string;
  reason?: string;
}

export interface BatchUpdateStatusInput {
  ids: string[];
  dimension: 'scheduling' | 'process' | 'lifecycle';
  status: string;
  reason?: string;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'production-records';

// ===================== Hooks =====================

/** 分页查询生产记录列表 */
export function useProductionRecordsQuery(params: ProductionRecordQueryParams = {}) {
  return useQuery<PaginatedResponse<ProductionRecord>>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records', { params });
      return res.data;
    },
  });
}

/** 查询单个生产记录详情 */
export function useProductionRecordQuery(id: string | undefined) {
  return useQuery<ProductionRecord>({
    queryKey: [QUERY_KEY, 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get(`/production-records/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 查询子记录（合片树） */
export function useProductionRecordChildrenQuery(id: string | undefined) {
  return useQuery<ProductionRecord[]>({
    queryKey: [QUERY_KEY, 'children', id],
    queryFn: async () => {
      const res = await apiClient.get(`/production-records/${id}/children`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 查询生产记录树（只返回顶层成品，包含 children 嵌套） */
export function useProductionRecordTreeQuery(params: ProductionRecordQueryParams = {}) {
  return useQuery<ProductionRecord[]>({
    queryKey: [QUERY_KEY, 'tree', params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/tree', { params });
      return res.data;
    },
  });
}

/** 创建单条生产记录 */
export function useCreateProductionRecordMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProductionRecordInput) => {
      const res = await apiClient.post('/production-records', input);
      return res.data as ProductionRecord;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量创建生产记录 */
export function useBatchCreateProductionRecordsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (records: CreateProductionRecordInput[]) => {
      const res = await apiClient.post('/production-records/batch', { records });
      return res.data as ProductionRecord[];
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新生产记录状态（三维度） */
export function useUpdateProductionRecordStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateStatusInput & { id: string }) => {
      const res = await apiClient.patch(`/production-records/${id}/status`, input);
      return res.data as ProductionRecord;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量更新生产记录状态 */
export function useBatchUpdateProductionRecordStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: BatchUpdateStatusInput) => {
      const res = await apiClient.post('/production-records/batch-status', input);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除生产记录 */
export function useDeleteProductionRecordMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/production-records/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除生产记录 */
export function useBatchDeleteProductionRecordsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/production-records/batch-delete', { ids });
      return res.data as { deleted: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

// ===================== 工序看板分组数据 =====================

export interface ProcessGroup {
  processName: string;
  techniqueId: string | null;
  sequence: number;
  counts: { pending: number; in_progress: number; completed: number };
  records: ProductionRecord[];
}

/** 按工序分组查询（工序看板数据源） */
export function useProductionRecordGroupByProcessQuery(params: {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string;
} = {}) {
  return useQuery<ProcessGroup[]>({
    queryKey: [QUERY_KEY, 'group-by-process', params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/group-by-process', { params });
      return res.data;
    },
    // 不限制必须传参数，无参数时查询全部数据
  });
}

export interface ProcessInfo {
  processName: string;
  sequence: number;
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
}

/** 获取工序列表（用于看板Tab切换） */
export function useProductionProcessesQuery(params: {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string;
} = {}) {
  return useQuery<ProcessInfo[]>({
    queryKey: [QUERY_KEY, 'processes', params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/processes', { params });
      return res.data;
    },
  });
}

/** 按工序查询生产记录列表（用于工序看板分页表格） */
export function useProductionRecordsByProcessQuery(params: {
  productionOrderId?: string;
  productionDetailId?: string;
  processName?: string;
  page?: number;
  pageSize?: number;
  schemeId?: string;
}) {
  return useQuery<{
    list: ProductionRecord[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>({
    queryKey: [QUERY_KEY, 'by-process', params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/by-process', { params });
      return res.data;
    },
  });
}

// ===================== 工序流水线进度 =====================

/** 工序流水线进度项（含已完成统计） */
export interface ProcessPipelineInfo {
  processName: string;
  sequence: number;
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
}

/** 获取工序流水线进度（含已完成统计，用于流水线视图） */
export function useProcessPipelineProgressQuery(params: {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string;
} = {}) {
  return useQuery<ProcessPipelineInfo[]>({
    queryKey: [QUERY_KEY, 'process-pipeline-progress', params],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/process-pipeline-progress', { params });
      return res.data;
    },
    enabled: !!params.productionOrderId,
  });
}
