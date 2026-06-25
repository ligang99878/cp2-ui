import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

/** 自定义字段定义 */
export interface CustomFieldDef {
  id: string;
  tenantId: string;
  fieldKey: string;
  fieldName: string;
  fieldType: 'text' | 'number' | 'date' | 'boolean' | 'select';
  statScope: 'item' | 'group' | 'process_stat';
  dataSourceType: 'static' | 'order_ext' | 'expression' | 'aggregate' | 'production_params';
  sourceConfig: Record<string, unknown> | null;
  groupKey: string | null;
  groupName: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  applicableCategory: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
}

/** 创建自定义字段输入 */
export interface CreateCustomFieldDefInput {
  fieldKey: string;
  fieldName: string;
  fieldType?: 'text' | 'number' | 'date' | 'boolean' | 'select';
  statScope?: 'item' | 'group' | 'process_stat';
  dataSourceType: 'static' | 'order_ext' | 'expression' | 'aggregate' | 'production_params';
  sourceConfig?: Record<string, unknown>;
  groupKey?: string;
  groupName?: string;
  icon?: string;
  sortOrder?: number;
  applicableCategory?: string;
}

/** 更新自定义字段输入 */
export interface UpdateCustomFieldDefInput extends Partial<CreateCustomFieldDefInput> {
  id?: string;
}

/** 查询参数 */
export interface CustomFieldDefsQuery {
  page?: number;
  pageSize?: number;
  category?: string;
  search?: string;
}

/** 分页响应 */
export interface PaginatedCustomFieldDefs {
  items: CustomFieldDef[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'custom-field-defs';

// ===================== Hooks =====================

/** 获取自定义字段列表（支持按 category 过滤） */
export function useCustomFieldDefsQuery(params?: CustomFieldDefsQuery) {
  return useQuery<PaginatedCustomFieldDefs>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      const res = await apiClient.get('/custom-field-defs', { params });
      return res.data;
    },
  });
}

/** 获取租户启用的自定义字段列表 */
export function useActiveCustomFieldDefsQuery(category?: string) {
  return useQuery<CustomFieldDef[]>({
    queryKey: [QUERY_KEY, 'active', category],
    queryFn: async () => {
      const res = await apiClient.get('/custom-field-defs/active', {
        params: category ? { category } : {},
      });
      return res.data;
    },
  });
}

/** 获取单个自定义字段详情 */
export function useCustomFieldDefQuery(id: string | null) {
  return useQuery<CustomFieldDef>({
    queryKey: [QUERY_KEY, id],
    queryFn: async () => {
      const res = await apiClient.get(`/custom-field-defs/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 创建自定义字段 */
export function useCreateCustomFieldDefMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCustomFieldDefInput) => {
      const res = await apiClient.post('/custom-field-defs', input);
      return res.data as CustomFieldDef;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新自定义字段 */
export function useUpdateCustomFieldDefMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: UpdateCustomFieldDefInput & { id: string }) => {
      const res = await apiClient.patch(`/custom-field-defs/${id}`, input);
      return res.data as CustomFieldDef;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除自定义字段 */
export function useDeleteCustomFieldDefMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/custom-field-defs/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除自定义字段 */
export function useBatchDeleteCustomFieldDefsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/custom-field-defs/batch-delete', {
        ids,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}
