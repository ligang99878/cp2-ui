/**
 * Lightweight JWT payload decoder (no signature verification).
 * Used client-side to check token expiration before making requests.
 */
export function getTokenExpiry(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]!));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Check if a JWT token will expire within the given threshold (in seconds).
 * 检查 JWT token 是否将在给定阈值（秒）内过期，过期或即将过期返回 true。
 */
export function isTokenExpiringSoon(token: string, thresholdSeconds = 300): boolean {
  const exp = getTokenExpiry(token);
  if (exp === null) return false;
  const now = Math.floor(Date.now() / 1000);
  return exp - now < thresholdSeconds;
}

/**
 * Extract the `scope` claim from a JWT payload.
 * 从 JWT payload 中提取 `scope` 字段（后端 resolveScope() 写入，'platform' | 'tenant' | 'partner'）。
 *
 * 该方法是前端消费 scope 的唯一入口；scope 真实源由后端 resolveScope() 决定，
 * 前端不得通过 roles 等其他字段反推。
 *
 * 支持三种 scope（scope 值白名单）：
 * - 'platform'：平台域用户（platform，平台超管 / 平台运营）
 * - 'tenant'：租户域用户（tenant，租户内成员）
 * - 'partner'：伙伴域用户（partner，跨租户伙伴成员；后端 resolveScope() 上线后生效）
 *
 * Returns null when the token is invalid, or when the scope claim is missing
 * or has an unexpected value.
 * 返回 null：token 无效、缺少 scope 字段、或字段值不在白名单内。
 */
export function getTokenScope(
  token: string | null | undefined,
): 'platform' | 'tenant' | 'partner' | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload: unknown = JSON.parse(atob(parts[1]!));
    if (typeof payload !== 'object' || payload === null) return null;
    const scope = (payload as { scope?: unknown }).scope;
    // 白名单判断：仅放行后端 resolveScope() 已定义的三种合法 scope，防伪造 token 绕过
    if (scope === 'platform' || scope === 'tenant' || scope === 'partner') return scope;
    return null;
  } catch {
    return null;
  }
}
