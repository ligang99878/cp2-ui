'use client';

import { useCallback, useMemo } from 'react';
import { useAuthStore } from '../stores/auth.store';
import type { UserPermissionMap, MenuPermissionGrant } from '@pane/shared';

/**
 * Hook for checking user permissions from the menuPerms stored in auth state.
 *
 * Usage:
 *   const { hasMenu, hasOp, isFilterDenied, menuPerms } = usePermission();
 *   if (hasMenu('iam', 'users')) { ... }
 *   if (hasOp('iam', 'users', 'create')) { ... }
 *   if (isFilterDenied('iam', 'users', 'other_users_data')) { ... }
 */
const skipAuth = import.meta.env.VITE_SKIP_AUTH === 'true';

export function usePermission() {
  const user = useAuthStore((s) => s.user);

  const menuPerms: UserPermissionMap = useMemo(
    () => (user?.menuPerms as UserPermissionMap) ?? {},
    [user?.menuPerms],
  );

  /** Check if user has access to a menu */
  const hasMenu = useCallback(
    (systemCode: string, menuCode: string): boolean => {
      if (skipAuth) return true;
      return !!menuPerms[`${systemCode}:${menuCode}`];
    },
    [menuPerms],
  );

  /** Check if user has a specific operation on a menu */
  const hasOp = useCallback(
    (systemCode: string, menuCode: string, operationCode: string): boolean => {
      if (skipAuth) return true;
      const grant = menuPerms[`${systemCode}:${menuCode}`];
      if (!grant) return false;
      return grant.ops.includes(operationCode);
    },
    [menuPerms],
  );

  /** Check if a data filter is denied (i.e., its WHERE clause will be applied) */
  const isFilterDenied = useCallback(
    (systemCode: string, menuCode: string, filterCode: string): boolean => {
      if (skipAuth) return false;
      const grant = menuPerms[`${systemCode}:${menuCode}`];
      if (!grant) return false;
      return grant.df.includes(filterCode);
    },
    [menuPerms],
  );

  /** Get the full grant for a menu */
  const getMenuGrant = useCallback(
    (systemCode: string, menuCode: string): MenuPermissionGrant | undefined => {
      return menuPerms[`${systemCode}:${menuCode}`];
    },
    [menuPerms],
  );

  /** Get all accessible menu codes for a system */
  const getAccessibleMenus = useCallback(
    (systemCode: string): string[] => {
      const prefix = `${systemCode}:`;
      return Object.keys(menuPerms)
        .filter((key) => key.startsWith(prefix))
        .map((key) => key.substring(prefix.length));
    },
    [menuPerms],
  );

  return { menuPerms, hasMenu, hasOp, isFilterDenied, getMenuGrant, getAccessibleMenus };
}
