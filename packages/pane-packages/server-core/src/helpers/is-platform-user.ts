/**
 * Platform-level roles — retained for reference / logging only;
 * no longer used as a fallback detection mechanism.
 */
// const PLATFORM_ROLES = new Set(['super_admin', 'platform_admin']);

/**
 * User object shape as extracted by JwtStrategy.
 */
export interface RequestUser {
  id: string;
  username?: string;
  tenantId?: string;
  membershipId?: string;
  roles?: string[];
  scope?: string;
  menuPerms?: Record<string, unknown>;
  apiResources?: string[];
}

/**
 * Determine whether the given user is a platform-level user
 * who should bypass tenant-level data filtering.
 *
 * Single-source: JWT `scope` claim (set by auth-token.service at token mint).
 * No fallback to roles — eliminates dual-source ambiguity (P0-4).
 */
export function isPlatformUser(user: RequestUser): boolean {
  return user.scope === 'platform';
}
