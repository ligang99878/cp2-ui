import { MDG_API } from '@pane/shared';
import { useSiteConfig } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';

import { extractApiList } from '@/api/api-utils';


interface EntityTypeSummary {
  code: string;
  name: string;
}

/**
 * 从 Entity Types API 获取实体类型标签映射。
 * 返回 code → name 的映射（如 { Item: '物料', Bom: '物料清单', ... }）
 */
export function useEntityTypeLabelsQuery() {
  const { apiClient } = useSiteConfig();

  const { data: labelMap = {}, isLoading } = useQuery({
    queryKey: ['entityTypes', 'labels'],
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.entityTypes.list());
      const data: EntityTypeSummary[] = extractApiList<EntityTypeSummary>(res);
      const map: Record<string, string> = {};
      for (const item of data) {
        map[item.code] = item.name;
      }
      return map;
    },
    staleTime: 5 * 60 * 1000,
  });

  return { labelMap, isLoading };
}
