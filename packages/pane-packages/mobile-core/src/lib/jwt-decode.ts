/**
 * Lightweight JWT payload decoder (no signature verification).
 * Adapted from @pane/web-core for Taro/mini-program environment
 * where `atob` is not available.
 */

/**
 * Decode a Base64 string (URL-safe variant) into a UTF-8 string.
 * Replaces `atob` which is unavailable in mini-program runtimes.
 */
function base64Decode(encoded: string): string {
  // Restore URL-safe chars
  let str = encoded.replace(/-/g, '+').replace(/_/g, '/');
  // Pad to multiple of 4
  const pad = str.length % 4;
  if (pad) {
    if (pad === 1) throw new Error('Invalid base64 string');
    str += '='.repeat(4 - pad);
  }
  const bytes = Buffer
    ? Buffer.from(str, 'base64')
    : Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Decode JWT payload and return `exp` (epoch seconds), or null. */
export function getTokenExpiry(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(base64Decode(parts[1]!));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Check if a JWT token will expire within the given threshold (in seconds).
 * Returns true when the token is expired or about to expire.
 */
export function isTokenExpiringSoon(token: string, thresholdSeconds = 300): boolean {
  const exp = getTokenExpiry(token);
  if (exp === null) return false;
  const now = Math.floor(Date.now() / 1000);
  return exp - now < thresholdSeconds;
}

/**
 * Extract the `scope` claim from a JWT payload.
 * The scope is determined server-side by resolveScope(); the frontend
 * must NOT infer scope from roles or other fields.
 */
export function getTokenScope(
  token: string | null | undefined,
): 'platform' | 'tenant' | 'partner' | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload: unknown = JSON.parse(base64Decode(parts[1]!));
    if (typeof payload !== 'object' || payload === null) return null;
    const scope = (payload as { scope?: unknown }).scope;
    if (scope === 'platform' || scope === 'tenant' || scope === 'partner') return scope;
    return null;
  } catch {
    return null;
  }
}
