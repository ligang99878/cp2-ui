import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

interface DashboardStats {
  entityTypes: { total: number; byCompleteness: Record<string, number> };
  characteristics: { total: number; withFormula: number };
  unitsOfMeasure: number;
  instances: {
    Item: number;
    Operation: number;
    WorkCenter: number;
    Equipment: number;
    categories: number;
    OperationType: number;
    WorkCenterType: number;
    EquipmentType: number;
    UnitConversion: number;
  };
  boms: { total: number; bomSteps: number; bomLines: number };
  verification: { formulaPassRate: number | null; formPassRate: number | null };
  governance: { activeTenants: number; totalTenants: number; recentSyncSuccessRate: number };
}

export interface OperationsStats {
  pendingApproval: number;
  receiving: number;
  pendingShipment: number;
  stockAlerts: number;
}

export function useDashboardStatsQuery() {
  return useQuery<DashboardStats>({
    queryKey: queryKeys.dashboard.stats(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.admin.dashboardStats());
      return res.data;
    },
    staleTime: 30_000,
    retry: 1, // 降低重试次数，避免后端离线时频繁失败日志（Reduce retries when backend is offline）
    throwOnError: false, // 覆盖全局 throwOnError，避免 5xx 触发 Error Boundary（Prevent 5xx from triggering Next.js error overlay）
  });
}

export function useOperationsStatsQuery() {
  return useQuery<OperationsStats>({
    queryKey: queryKeys.dashboard.operationsStats(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.admin.operationsStats());
      return res.data;
    },
    staleTime: 30_000,
    retry: 1, // 降低重试次数（Reduce retries when backend is offline）
    throwOnError: false, // 覆盖全局 throwOnError（Prevent 5xx from triggering error overlay）
  });
}
