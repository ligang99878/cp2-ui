import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface OptimizeParam {
  id: string;
  tenantId: string;
  paramName: string;
  name: string;
  description: string | null;
  constraints: unknown[];
  tableData: unknown[];
  isGenerated?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface OptimizeParamQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortField?: string;
  sortOrder?: string;
}

export interface CreateOptimizeParamInput {
  paramName: string;
  name: string;
  description?: string;
  constraints?: unknown[];
  tableData?: unknown[];
  isGenerated?: boolean;
}

export interface UpdateOptimizeParamInput {
  paramName?: string;
  name?: string;
  description?: string;
  constraints?: unknown[];
  tableData?: unknown[];
  isGenerated?: boolean;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'optimize-params';

// ===================== Hooks =====================

/** 分页查询优化参数列表 */
export function useOptimizeParamsQuery(params: OptimizeParamQueryParams = {}) {
  return useQuery<PaginatedResponse<OptimizeParam>>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      const res = await apiClient.get('/optimize-params', { params });
      return res.data;
    },
  });
}

/** 查询单个优化参数详情 */
export function useOptimizeParamQuery(id: string | undefined) {
  return useQuery<OptimizeParam>({
    queryKey: [QUERY_KEY, 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get(`/optimize-params/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 创建优化参数 */
export function useCreateOptimizeParamMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateOptimizeParamInput) => {
      const res = await apiClient.post('/optimize-params', input);
      return res.data as OptimizeParam;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新优化参数 */
export function useUpdateOptimizeParamMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateOptimizeParamInput & { id: string }) => {
      const res = await apiClient.patch(`/optimize-params/${id}`, input);
      return res.data as OptimizeParam;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除优化参数（软删除） */
export function useDeleteOptimizeParamMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/optimize-params/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除优化参数（软删除） */
export function useBatchDeleteOptimizeParamsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/optimize-params/batch-delete', { ids });
      return res.data as { deleted: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}
