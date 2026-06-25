import { useMutation } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

interface ApiTrialParams {
  method: string;
  url: string;
  params?: Record<string, string>;
  data?: unknown;
}

interface ApiTrialResult {
  status: number;
  data: unknown;
}

/**
 * Hook for sending trial API requests in the API Explorer.
 */
export function useApiTrialMutation() {
  return useMutation<ApiTrialResult, Error, ApiTrialParams>({
    mutationFn: async ({ method, url, params, data }) => {
      const res = await apiClient.request({ method, url, params, data });
      return { status: res.status, data: res.data };
    },
    onError: (error: Error) => {
      console.error('API 试用请求失败', error);
    },
  });
}
