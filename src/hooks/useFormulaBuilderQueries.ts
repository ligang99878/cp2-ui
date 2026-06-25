import { MDG_API } from '@pane/shared';
import { useMutation } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

interface FormulaTrialParams {
  formula: string;
  variables: Record<string, number>;
}

interface FormulaTrialResult {
  result: number | null;
  error: string | null;
}

/**
 * Hook for performing formula trial evaluation.
 */
export function useFormulaTrialMutation() {
  return useMutation<FormulaTrialResult, Error, FormulaTrialParams>({
    mutationFn: async ({ formula, variables }) => {
      const res = await apiClient.post(MDG_API.computation.trialEvaluate(), {
        formula,
        variables,
      });
      const data: FormulaTrialResult = res.data;
      return data;
    },
    onError: (error: Error) => {
      console.error('公式试算失败', error);
    },
  });
}
