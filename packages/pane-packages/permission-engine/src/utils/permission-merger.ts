import type {
  MenuPermissionGrant,
  UserPermissionMap,
  SystemPermissionConfig,
} from '@pane/shared';

/**
 * Merges permissions from multiple roles into a single UserPermissionMap.
 *
 * Merge strategy per menu (most permissive wins):
 *   - ops: union of all role operations
 *   - df:  intersection of denied arrays (any role allows a filter → allowed)
 *   - cols: '*' if any role has '*', otherwise union of column arrays
 */
export function mergePermissions(
  roleMaps: UserPermissionMap[],
  _systemConfigs?: SystemPermissionConfig[],
): UserPermissionMap {
  const result: UserPermissionMap = {};

  for (const roleMap of roleMaps) {
    for (const [menuKey, grant] of Object.entries(roleMap)) {
      const existing = result[menuKey];
      if (!existing) {
        result[menuKey] = {
          ops: [...grant.ops],
          df: [...grant.df],
          cols: grant.cols === '*' ? '*' : [...grant.cols],
        };
      } else {
        result[menuKey] = mergeGrants(existing, grant);
      }
    }
  }

  return result;
}

function mergeGrants(
  a: MenuPermissionGrant,
  b: MenuPermissionGrant,
): MenuPermissionGrant {
  // Union operations (most permissive)
  const ops = Array.from(new Set([...a.ops, ...b.ops]));

  // Intersection of denied filters (any role allows → allowed)
  // Only keep filters denied by BOTH roles
  const dfSetA = new Set(a.df);
  const df = b.df.filter((code) => dfSetA.has(code));

  // Union columns: '*' wins
  let cols: '*' | string[];
  if (a.cols === '*' || b.cols === '*') {
    cols = '*';
  } else {
    cols = Array.from(new Set([...a.cols, ...b.cols]));
  }

  return { ops, df, cols };
}
