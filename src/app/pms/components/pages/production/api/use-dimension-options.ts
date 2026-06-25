import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

/**
 * 分架维度选项项（来自 GET /racks/dimension-options）
 */
export interface DimensionOptionItem {
  /** 参数 code（如 thickness、color） */
  code: string;
  /** 显示名称（如 "厚度"、"颜色"） */
  label: string;
  /** 单位（如 "mm"、""） */
  unit: string;
  /** 是否为数字类型 */
  isNumeric: boolean;
  /** 数据来源分类 */
  source: string;
}

/**
 * 获取分架维度选项（从生产记录参数动态聚合）
 * 用于替代前端硬编码的 HARD_RULE_FIELD_OPTIONS
 */
export function useDimensionOptionsQuery() {
  return useQuery<DimensionOptionItem[]>({
    queryKey: ['racks', 'dimension-options'],
    queryFn: async () => {
      const res = await apiClient.get<DimensionOptionItem[]>('/racks/dimension-options');
      return res.data ?? [];
    },
  });
}
