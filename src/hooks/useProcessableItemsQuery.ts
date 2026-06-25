import { useQuery } from '@tanstack/react-query';

import { fetchProcessableItems } from '@/services/mdm';

export function useProcessableItemsQuery(
  categoryIdsParam: string | undefined,
  search: string,
) {
  return useQuery({
    queryKey: ['processable-items', categoryIdsParam, search],
    queryFn: async () => {
      if (!categoryIdsParam) return [];
      const params: { categoryId: string; pageSize?: number; search?: string } = { pageSize: 200, categoryId: categoryIdsParam };
      if (search) params.search = search;
      return fetchProcessableItems(params);
    },
    enabled: !!categoryIdsParam,
    staleTime: 30_000,
  });
}
