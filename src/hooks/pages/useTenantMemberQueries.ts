import { MDG_API } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ────────────────────────────────────────────────────────

export interface TenantMember {
  id: string;
  userId: string;
  username: string;
  realName: string | null;
  phone: string | null;
  roles: { id: string; name: string }[];
  joinedAt: string;
}

export interface CreateMemberPayload {
  username: string;
  password: string;
  phone: string;
  realName?: string;
  email?: string;
  roleIds?: string[];
}

// ── Query: list tenant members（获取租户成员列表） ────────────────

export function useTenantMembersQuery(tenantCode: string) {
  return useQuery<TenantMember[]>({
    queryKey: queryKeys.tenantMembership.list(tenantCode),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.tenantMemberships.list(), {
        params: { tenantCode },
      });
      return extractApiList<TenantMember>(res);
    },
    staleTime: 30_000,
  });
}

// ── Mutation: create member（直接新建成员） ──────────────────────

export function useCreateTenantMemberMutation(tenantCode: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateMemberPayload) => {
      await apiClient.post(MDG_API.tenantMemberships.create(), {
        ...payload,
        tenantCode,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantMembership.list(tenantCode) });
    },
    onError: (error) => { console.error('新建成员失败', error); },
  });
}

// ── Mutation: remove member（移除成员） ──────────────────────────

export function useRemoveMemberMutation(tenantCode: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(MDG_API.tenantMemberships.remove(id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantMembership.list(tenantCode) });
    },
    onError: (error) => { console.error('移除成员失败', error); },
  });
}
