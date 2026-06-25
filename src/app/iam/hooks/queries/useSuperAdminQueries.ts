/**
 * useSuperAdminQueries — IAM 超管管理页面的数据 hooks（Query/Mutation）
 *
 * API 调用通过 service 层封装，不直接调用 apiClient。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/hooks/query-keys';

import {
  fetchSuperAdmins,
  fetchSuperAdminMembers,
  createSuperAdminMember,
  updateMember,
  toggleMemberStatus,
  type CreateMemberInput,
  type UpdateMemberInput,
} from '@/app/iam/services/super-admin.service';

// 重新导出类型，保持向后兼容
export type {
  SuperAdmin,
  Member,
  CreateMemberInput,
  UpdateMemberInput,
} from '@/app/iam/services/super-admin.service';

/** 获取超管列表（GET /users/super-admins） */
export function useSuperAdminsQuery() {
  return useQuery({
    queryKey: queryKeys.superAdmin.all,
    queryFn: fetchSuperAdmins,
    throwOnError: false,
  });
}

/** 获取指定超管下属员工（GET /users/super-admins/:id/members） */
export function useSuperAdminMembersQuery(selectedAdminId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.superAdmin.members(selectedAdminId),
    queryFn: () => fetchSuperAdminMembers(selectedAdminId!),
    enabled: !!selectedAdminId,
    throwOnError: false,
  });
}

/** 创建员工（POST /users/super-admins/:id/members） */
export function useCreateMemberMutation(selectedAdminId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMemberInput) =>
      createSuperAdminMember(selectedAdminId!, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.superAdmin.members(selectedAdminId) });
    },
  });
}

/** 更新员工（PATCH /users/:id） */
export function useUpdateMemberMutation(selectedAdminId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateMemberInput & { id: string }) =>
      updateMember(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.superAdmin.members(selectedAdminId) });
    },
  });
}

/** 切换员工状态（PATCH /users/:id 更新 status 字段） */
export function useToggleMemberStatusMutation(selectedAdminId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      toggleMemberStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.superAdmin.members(selectedAdminId) });
    },
  });
}
