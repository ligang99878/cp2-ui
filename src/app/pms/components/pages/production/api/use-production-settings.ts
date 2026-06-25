import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface ProductionSetting {
  id: string;
  tenantId: string;
  deliveryBufferHours: number;
  cutoffTimeMin: number;
  dayStartTimeMin: number;
  vacationCalendar: unknown[];
  groupingRules: unknown;
  productionCycleConfig: Record<string, number>;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface UpdateProductionSettingInput {
  deliveryBufferHours?: number;
  cutoffTimeMin?: number;
  dayStartTimeMin?: number;
  vacationCalendar?: unknown[];
  groupingRules?: unknown;
  productionCycleConfig?: Record<string, number>;
}

// ===================== Query Keys =====================

const QUERY_KEY = 'production-settings';

// ===================== Hooks =====================

/** 获取当前租户的生产设置（单例） */
export function useProductionSettingsQuery() {
  return useQuery<ProductionSetting>({
    queryKey: [QUERY_KEY],
    queryFn: async () => {
      const res = await apiClient.get('/production-settings');
      return res.data;
    },
  });
}

/** 更新生产设置 */
export function useUpdateProductionSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateProductionSettingInput) => {
      const res = await apiClient.patch('/production-settings', input);
      const data: ProductionSetting = res.data;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

// ===================== 品类建议 =====================

export interface CategorySuggestion {
  categoryId: string;
  categoryName: string | null;
}

/** 获取品类建议列表（从生产明细中聚合） */
export function useCategorySuggestionsQuery() {
  return useQuery<CategorySuggestion[]>({
    queryKey: [QUERY_KEY, 'category-suggestions'],
    queryFn: async () => {
      const res = await apiClient.get('/production-settings/category-suggestions');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
