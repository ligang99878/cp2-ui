import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

export interface UserProfile {
  id: string;
  username: string;
  realName?: string;
  email?: string;
  phone?: string;
}

export function useAccountProfileQuery() {
  return useQuery<UserProfile>({
    queryKey: queryKeys.account.profile(),
    queryFn: async () => {
      const res = await apiClient.get('/auth/me');
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: { realName?: string; email?: string; phone?: string }) => {
      const res = await apiClient.patch('/auth/me', values);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.profile() });
    },
    onError: (error: unknown) => {
      console.error('Profile update failed:', error);
    },
  });
}
