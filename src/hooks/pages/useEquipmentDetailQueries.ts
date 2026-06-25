import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

import type { EquipmentDetailResponse } from '@/types/mdm-relations';

export function useEquipmentDetailQuery(equipmentId: string) {
  return useQuery<EquipmentDetailResponse>({
    queryKey: queryKeys.equipment.detail(equipmentId),
    queryFn: () => apiClient.get(MDG_API.equipments.detail(equipmentId)).then((r) => r.data ?? r),
    enabled: !!equipmentId,
    staleTime: 30_000,
  });
}
