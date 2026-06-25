import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface LabelTemplate {
  id: string;
  tenantId: string;
  customerId: string | null;
  category: string;
  name: string;
  isDefault: boolean;
  paperSizeKey: string;
  paperWidthMm: number;
  paperHeightMm: number;
  templateContent: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface CreateLabelTemplateInput {
  category: string;
  name: string;
  isDefault?: boolean;
  paperSizeKey: string;
  paperWidthMm: number;
  paperHeightMm: number;
  templateContent: Record<string, unknown>;
  customerId?: string;
}

export interface UpdateLabelTemplateInput extends Partial<CreateLabelTemplateInput> {
  id?: string;
}

export interface LabelTemplatesQuery {
  page?: number;
  pageSize?: number;
  category?: string;
  search?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginatedLabelTemplates {
  data: LabelTemplate[];
  meta: PaginationMeta;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'label-templates';

// ===================== Hooks =====================

/** 获取标签模板列表（支持按 category 过滤） */
export function useLabelTemplatesQuery(params?: LabelTemplatesQuery) {
  return useQuery<PaginatedLabelTemplates>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      const res = await apiClient.get('/label-templates', { params });
      return res.data;
    },
  });
}

/** 获取标签模板详情 */
export function useLabelTemplateQuery(id: string | null) {
  return useQuery<LabelTemplate>({
    queryKey: [QUERY_KEY, id],
    queryFn: async () => {
      const res = await apiClient.get(`/label-templates/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 创建标签模板 */
export function useCreateLabelTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateLabelTemplateInput) => {
      const res = await apiClient.post('/label-templates', input);
      return res.data as LabelTemplate;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新标签模板 */
export function useUpdateLabelTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: UpdateLabelTemplateInput & { id: string }) => {
      const res = await apiClient.patch(`/label-templates/${id}`, input);
      return res.data as LabelTemplate;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除标签模板 */
export function useDeleteLabelTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/label-templates/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除标签模板 */
export function useBatchDeleteLabelTemplatesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/label-templates/batch-delete', {
        ids,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 智能选择模板响应 */
export interface ResolveLabelTemplateResult {
  data: LabelTemplate | null;
  resolveSource: 'customer' | 'tenant_default' | null;
}

/** 智能选择标签模板（客户专属 > 租户默认） */
export function useResolveLabelTemplateMutation() {
  return useMutation({
    mutationFn: async (input: { category: string; customerId?: string }) => {
      const res = await apiClient.post('/label-templates/resolve', input);
      return res.data as ResolveLabelTemplateResult;
    },
  });
}
