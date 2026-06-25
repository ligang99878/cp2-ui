import { Injectable } from '@nestjs/common';
import type { UserPermissionMap, MenuPermissionGrant } from '@pane/shared';

/**
 * Service: resolves effective permissions from the JWT-carried menuPerms.
 * Utility layer that simplifies guard/interceptor logic.
 */
@Injectable()
export class PermissionResolverService {
  /**
   * Get the full permission map from the request user.
   * Returns an empty object for legacy JWTs (no menuPerms).
   */
  getPermissionMap(user: Record<string, unknown>): UserPermissionMap {
    return (user?.menuPerms as UserPermissionMap) ?? {};
  }

  /**
   * Get the grant for a specific menu.
   * Returns undefined if the user has no access.
   */
  getMenuGrant(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): MenuPermissionGrant | undefined {
    const perms = this.getPermissionMap(user);
    return perms[`${systemCode}:${menuCode}`];
  }

  /**
   * Check if the user has access to a menu.
   */
  hasMenuAccess(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): boolean {
    return !!this.getMenuGrant(user, systemCode, menuCode);
  }

  /**
   * Check if the user has a specific operation on a menu.
   */
  hasOperation(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
    operationCode: string,
  ): boolean {
    const grant = this.getMenuGrant(user, systemCode, menuCode);
    if (!grant) return false;
    return grant.ops.includes(operationCode);
  }

  /**
   * Get the allowed columns for a menu.
   * Returns '*' (all columns) or an array of column codes.
   */
  getAllowedColumns(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): '*' | string[] {
    const grant = this.getMenuGrant(user, systemCode, menuCode);
    if (!grant) return [];
    return grant.cols;
  }

  /**
   * Get the DENIED data filter codes for a menu.
   * Returns an array of filter codes whose WHERE clauses should be applied.
   * Empty array means no restrictions (all data visible).
   */
  getDeniedFilters(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): string[] {
    const grant = this.getMenuGrant(user, systemCode, menuCode);
    if (!grant) return [];
    const df = grant.df;
    // Backwards compatibility: old JWTs may carry df as a single string (e.g. "all_data")
    if (typeof df === 'string') {
      return df ? [df] : [];
    }
    if (!Array.isArray(df)) return [];
    return df;
  }
}
