import { useAuthStore } from '../stores/auth.store';

/**
 * 获取当前生效的租户 UUID（tenantId）。
 * - 租户账号登录：返回 user.membership.tenantId（UUID 形式，与数据库主键一致）
 * - 平台账号登录：返回 null
 *
 * 与 useTenantCode 的区别：
 *   - useTenantCode 返回人类可读的租户编码（如 "demo-corp"），用于展示与按 code 过滤的 API
 *   - useTenantId   返回 UUID，用于按数据库主键查询的 API（如 /billing/subscriptions/by-tenant/:tenantId）
 */
export function useTenantId(): string | null {
  const user = useAuthStore((s) => s.user);
  // 用户对象上可能携带 membership（租户账号登录时），平台账号不携带
  interface UserWithMembership { membership?: { tenantId?: string } }
  const membership = (user as UserWithMembership | null | undefined)?.membership;
  return membership?.tenantId ?? null;
}
