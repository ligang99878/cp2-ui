import { useAuthStore } from '../stores/auth.store';

/**
 * 获取当前生效的租户编码。
 * - 租户账号登录：返回 user.membership.tenantCode
 * - 平台账号登录：返回 null
 */
export function useTenantCode(): string | null {
  const user = useAuthStore((s) => s.user);
  // 用户对象上可能携带 membership（租户账号登录时），平台账号不携带
  interface UserWithMembership { membership?: { tenantCode?: string } }
  const membership = (user as UserWithMembership | null | undefined)?.membership;
  return membership?.tenantCode ?? null;
}
