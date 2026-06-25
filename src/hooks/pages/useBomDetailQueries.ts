import { useQuery, useMutation } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { bomDomainApi, bomGenericApi } from '@/api/bom.api';

// ── Query Hooks ──────────────────────────────────────────────────

export function useBomDetailQuery(bomId: string) {
  return useQuery<Record<string, unknown>>({
    queryKey: queryKeys.bom.detail(bomId),
    queryFn: async () => {
      const res = await bomDomainApi.getDetail(bomId);
      const payload = res.data as { data: Record<string, unknown> };
      return payload.data;
    },
    enabled: !!bomId,
    staleTime: 30_000,
  });
}

// ── Mutation Hooks ───────────────────────────────────────────────

export function usePublishBomMutation(bomId: string) {
  return useMutation({
    mutationFn: () => bomGenericApi.publish(bomId),
    onError: (error: unknown) => {
      console.error('Publish BOM failed:', error);
    },
  });
}

export function useArchiveBomMutation(bomId: string) {
  return useMutation({
    mutationFn: () => bomGenericApi.archive(bomId),
    onError: (error: unknown) => {
      console.error('Archive BOM failed:', error);
    },
  });
}

export function useRevertBomToDraftMutation(bomId: string) {
  return useMutation({
    mutationFn: () => bomGenericApi.revertToDraft(bomId),
    onError: (error: unknown) => {
      console.error('Revert BOM to draft failed:', error);
    },
  });
}

export function useDeleteBomMutation(bomId: string) {
  return useMutation({
    mutationFn: () => bomDomainApi.delete(bomId),
    onError: (error: unknown) => {
      console.error('Delete BOM failed:', error);
    },
  });
}

export function useCloneBomMutation(bomId: string) {
  return useMutation({
    mutationFn: () => bomDomainApi.clone(bomId),
    onError: (error: unknown) => {
      console.error('Clone BOM failed:', error);
    },
  });
}

export function useUpdateBomMetaMutation(bomId: string) {
  return useMutation({
    mutationFn: (values: { name: string; description?: string }) =>
      bomGenericApi.update(bomId, values),
    onError: (error: unknown) => {
      console.error('Update BOM meta failed:', error);
    },
  });
}

