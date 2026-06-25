import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';
import type { OpenApiSpec } from '@/types/api-explorer.types';

export function useOpenApiSpecQuery() {
  return useQuery<OpenApiSpec>({
    queryKey: queryKeys.openapi.spec(),
    queryFn: async () => {
      const res = await apiClient.get('/api/docs-json');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
