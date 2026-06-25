import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

interface RuleItem {
  id: string;
  entityTypeCode: string;
  instanceCode: string;
  instanceName: string;
  ruleType: string;
  expression: unknown;
  dependsOn: string[];
}

interface RulesOverview {
  total: number;
  summary: {
    derivedFormula: number;
    visibilityRule: number;
    formulaExpression: number;
  };
  rules: RuleItem[];
}

export type { RuleItem, RulesOverview };

export function useRulesOverviewQuery() {
  return useQuery<RulesOverview>({
    queryKey: queryKeys.rules.overview(),
    queryFn: async () => {
      const res = await apiClient.get('/admin/rules-overview');
      return res.data;
    },
    staleTime: 30_000,
  });
}
