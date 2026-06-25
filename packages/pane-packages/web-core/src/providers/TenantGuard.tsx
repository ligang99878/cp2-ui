/**
 * Tenant code extraction helper.
 *
 * 历史背景：本文件曾导出 `TenantGuard` 组件，用于在登录后通过子域名调用接口
 * 解析租户上下文。随着登录返回的用户对象自带 tenantId，前端不再需要任何
 * 租户验证/检查逻辑，`TenantGuard` 组件已被移除。
 *
 * 仍保留 `extractTenantCode`，供 `DashboardLayout` 等组件根据子域名识别
 * 租户域（domain='tenant'）使用。
 */

/**
 * Extract tenant code from the current hostname.
 *
 * Examples:
 *   anneng.localhost      → "anneng"
 *   localhost             → null
 *   anneng.example.com    → "anneng"
 *   192.168.1.1           → null
 */
export function extractTenantCode(hostname: string): string | null {
  // IP address — no subdomain
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) return null;

  const baseDomain = import.meta.env.VITE_BASE_DOMAIN || 'localhost';

  // hostname must end with the baseDomain and have a prefix
  if (!hostname.endsWith(`.${baseDomain}`)) return null;

  const prefix = hostname.slice(0, -(baseDomain.length + 1));
  if (!prefix || prefix.includes('.')) return null; // only single-level subdomain

  return prefix;
}
