import { useQuery } from '@tanstack/react-query';

import type { CascaderOption } from '../OptimizationParamsPage';

import { apiClient } from '@/api-client';

/**
 * 从生产记录的 production_params 中聚合约束选项
 * 返回 CascaderOption[] 格式：一级为参数名，二级为去重的参数值
 */
export function useConstraintOptionsQuery() {
  return useQuery<CascaderOption[]>({
    queryKey: ['production-records', 'constraint-options'],
    queryFn: async () => {
      const res = await apiClient.get('/production-records/constraint-options');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
