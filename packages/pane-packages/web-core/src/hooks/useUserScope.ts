import { useAuthStore } from '../stores/auth.store';
import { getTokenScope } from '../lib/jwt-decode';
import type { DomainScope } from '../stores/domain.store';

/**
 * 返回当前用户的身份作用域。
 *
 * 唯一真实源 = JWT payload 中的 `scope` 字段（由后端 resolveScope() 写入）。
 * 前端为纯消费方，禁止从 roles 或 membership.sourceType 等其他字段反推 scope，
 * 以保证「scope 单源」（scope-single-source）规则。
 *
 * - 'platform': JWT scope === 'platform'（平台超管 / 平台运营）
 * - 'partner':  JWT scope === 'partner'（跨租户伙伴成员）
 * - 'tenant':   其他情况（租户员工，默认）
 *
 * The single source of truth for `scope` is the backend's resolveScope();
 * the frontend purely consumes the JWT claim and never re-derives it from
 * roles or membership fields.
 */
export function useUserScope(): DomainScope {
  const accessToken = useAuthStore((s) => s.accessToken);
  const scope = getTokenScope(accessToken);
  if (scope === 'platform') return 'platform';
  if (scope === 'partner') return 'partner';
  return 'tenant';
}
