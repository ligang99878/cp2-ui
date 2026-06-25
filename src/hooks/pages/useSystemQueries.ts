import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

export interface HealthCheck {
  serverOnline: boolean;
  dbConnected: boolean;
  responseTime: number;
}

interface StatItem {
  key: string;
  endpoint: string;
}

// ── SystemHealthPage hooks ────────────────────────────────────

export function useSystemHealthCheckQuery() {
  return useQuery<HealthCheck>({
    queryKey: queryKeys.system.health(),
    queryFn: async () => {
      let serverOnline = false;
      let dbConnected = false;
      const start = performance.now();

      try {
        const res = await apiClient.get(MDG_API.items.list(), { params: { countOnly: true } });
        serverOnline = true;
        dbConnected = Array.isArray(res.data?.data);
      } catch {
        /* server or db down */
      }

      const responseTime = Math.round(performance.now() - start);
      return { serverOnline, dbConnected, responseTime };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

// ── UsageStatsPage hooks ──────────────────────────────────────

export function useUsageStatsQuery(statItems: StatItem[]) {
  return useQuery({
    queryKey: queryKeys.system.usageStats(),
    queryFn: async () => {
      const results = await Promise.all(
        statItems.map(async (item) => {
          try {
            const res = await apiClient.get(item.endpoint, { params: { countOnly: true } });
            const total = res.data?.meta?.total ?? res.data?.data?.length ?? 0;
            return { key: item.key, count: total };
          } catch {
            return { key: item.key, count: 0 };
          }
        }),
      );
      return Object.fromEntries(results.map((r) => [r.key, r.count]));
    },
    staleTime: 60_000,
  });
}
