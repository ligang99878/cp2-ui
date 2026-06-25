import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

import type { WorkCenterDetailResponse } from '@/types/mdm-relations';

export function useWorkCenterDetailQuery(workCenterId: string) {
  return useQuery<WorkCenterDetailResponse>({
    queryKey: queryKeys.workCenter.detail(workCenterId),
    queryFn: () => apiClient.get(MDG_API.workCenters.detail(workCenterId)).then((r) => r.data ?? r),
    enabled: !!workCenterId,
    staleTime: 30_000,
  });
}
