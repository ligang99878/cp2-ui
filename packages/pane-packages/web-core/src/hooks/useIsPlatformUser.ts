import { useAuthStore } from '../stores/auth.store';
import { getTokenScope } from '../lib/jwt-decode';

/**
 * 判断当前用户是否为平台用户。
 *
 * 判断依据：直接消费后端 JWT payload 中的 `scope` 字段（由 resolveScope() 写入）。
 * scope 唯一真实源 = 后端 resolveScope()，前端为纯消费方，不得从 roles 反推。
 *
 * The single source of truth for `scope` is the backend's resolveScope();
 * the frontend purely consumes the JWT claim and never re-derives it from roles.
 */
export function useIsPlatformUser(): boolean {
  const accessToken = useAuthStore((s) => s.accessToken);
  return getTokenScope(accessToken) === 'platform';
}
