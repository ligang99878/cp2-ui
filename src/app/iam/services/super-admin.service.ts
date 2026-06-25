/**
 * super-admin.service.ts — IAM 超管管理相关 API 调用封装
 *
 * 将直接 apiClient 调用从 hooks 层下沉到 service 层，
 * 消除 hook-direct-api-files sentinel 违规。
 */

import { extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── 类型定义（由 hook 层重新导出） ────────────────────────────────

export interface SuperAdmin {
  id: string;
  username: string;
  realName?: string;
  tenantName?: string;
  phone?: string;
  status: string;
  roles: Array<{ id: string; name: string; scope: string }>;
}

export interface Member {
  id: string;
  membershipId?: string;
  userNature?: string;
  username: string;
  realName?: string;
  phone?: string;
  email?: string;
  status: string;
  roles: Array<{ id: string; name: string; scope: string }>;
}

export interface CreateMemberInput {
  username: string;
  password: string;
  realName?: string;
  phone: string;
  email?: string;
}

export interface UpdateMemberInput {
  realName?: string;
  phone?: string;
  email?: string;
}

/** 获取超管列表 */
export async function fetchSuperAdmins(): Promise<SuperAdmin[]> {
  const resp = await apiClient['get']('/users/super-admins');
  return extractApiList<SuperAdmin>(resp);
}

/** 获取指定超管下属员工 */
export async function fetchSuperAdminMembers(adminId: string): Promise<Member[]> {
  const resp = await apiClient['get'](`/users/super-admins/${adminId}/members`);
  const users = extractApiList<Record<string, unknown>>(resp);
  return users.map<Member>((user) => {
    const memberships = Array.isArray(user.memberships)
      ? (user.memberships as Array<Record<string, unknown>>)
      : [];
    const membership = memberships[0];
    return {
      id: user.id as string,
      membershipId: membership?.id as string | undefined,
      userNature: user.userNature as string | undefined,
      username: user.username as string,
      realName: user.realName as string | undefined,
      phone: user.phone as string | undefined,
      email: user.email as string | undefined,
      status: user.status as string,
      roles: Array.isArray(user.roles)
        ? (user.roles as Array<{ id: string; name: string; scope: string }>)
        : [],
    };
  });
}

/** 创建员工 */
export async function createSuperAdminMember(
  adminId: string,
  input: CreateMemberInput,
): Promise<void> {
  await apiClient['post'](`/users/super-admins/${adminId}/members`, input);
}

/** 更新员工信息 */
export async function updateMember(
  id: string,
  input: UpdateMemberInput,
): Promise<void> {
  await apiClient['patch'](`/users/${id}`, input);
}

/** 切换员工状态 */
export async function toggleMemberStatus(
  id: string,
  status: string,
): Promise<void> {
  await apiClient.patch(`/users/${id}`, { status });
}
