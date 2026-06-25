import type {
  UserPermissionMap,
  MenuPermissionGrant,
  SystemPermissionConfig,
  MenuConfig,
  MenuDefaultMode,
  MenuAuthMode,
  ItemAuthMode,
} from '@pane/shared';
import { mergePermissions } from './permission-merger';

/**
 * Shape of a role_menu_permissions database record (new JSON-based schema).
 */
export interface RoleMenuPermissionRecord {
  roleId: string;
  systemCode: string;
  menuCode: string;
  /** Menu authorization mode: deny_all | grant_selected | inherit | revoke_selected | allow_all */
  mode: MenuAuthMode;
  /** JSON map of operation code → ItemAuthMode, e.g. {"view":"allow","create":"deny"} */
  operations: Record<string, ItemAuthMode>;
  /** JSON map of data filter code → ItemAuthMode, e.g. {"other_users_data":"deny"} */
  dataFilters: Record<string, ItemAuthMode>;
  /** JSON map of column code → ItemAuthMode, e.g. {"phone":"deny"} */
  columns: Record<string, ItemAuthMode>;
}

/** Role-level mode: deny_all | custom | allow_all */
export type RoleMode = 'deny_all' | 'custom' | 'allow_all';

// ── Helper: build a lookup for system menus ─────────────────────────

interface MenuLookupEntry {
  systemCode: string;
  menuConfig: MenuConfig;
}

function buildMenuLookup(
  systemConfigs: SystemPermissionConfig[],
): Map<string, MenuLookupEntry> {
  const map = new Map<string, MenuLookupEntry>();
  for (const sys of systemConfigs) {
    for (const menu of sys.menus) {
      map.set(`${sys.code}:${menu.code}`, { systemCode: sys.code, menuConfig: menu });
    }
  }
  return map;
}

// ── Helper: build a full-access grant for a menu ────────────────────

function buildFullAccessGrant(menu: MenuConfig): MenuPermissionGrant {
  const ops = menu.operations.map((op) => op.code);
  const df: string[] = []; // no denied filters = all data visible
  return { ops, df, cols: '*' };
}

// ── Helper: resolve effective menu mode ─────────────────────────────

function resolveMenuMode(
  recordMode: MenuAuthMode,
  menuConfig: MenuConfig,
): MenuDefaultMode {
  if (recordMode === 'inherit') {
    return menuConfig.defaultMode ?? 'grant_selected';
  }
  return recordMode;
}

// ── Helper: resolve a single item's effective permission ────────────

function resolveItemPermission(
  itemMode: ItemAuthMode | undefined,
  baseIsAllow: boolean,
  configDefault: 'allow' | 'deny' | undefined,
): 'allow' | 'deny' {
  if (itemMode === undefined) {
    // Item not mentioned in JSON → follow base behavior
    return baseIsAllow ? 'allow' : 'deny';
  }
  if (itemMode === 'inherit') {
    return configDefault ?? (baseIsAllow ? 'allow' : 'deny');
  }
  return itemMode; // 'allow' or 'deny'
}

// ── Helper: build grant for a menu with grant_selected or revoke_selected mode ──

function buildMenuGrant(
  effectiveMode: 'grant_selected' | 'revoke_selected',
  record: RoleMenuPermissionRecord | undefined,
  menu: MenuConfig,
): MenuPermissionGrant | null {
  const baseIsAllow = effectiveMode === 'revoke_selected';

  // Resolve operations
  const ops: string[] = [];
  for (const opConfig of menu.operations) {
    const itemMode = record?.operations[opConfig.code];
    const resolved = resolveItemPermission(itemMode, baseIsAllow, opConfig.default);
    if (resolved === 'allow') {
      ops.push(opConfig.code);
    }
  }

  // If no operations are allowed, menu is effectively denied
  if (ops.length === 0) return null;

  // Resolve data filters — collect DENIED filter codes
  const df: string[] = [];
  for (const filterConfig of menu.dataFilters ?? []) {
    const itemMode = record?.dataFilters[filterConfig.code];
    const resolved = resolveItemPermission(itemMode, baseIsAllow, filterConfig.default);
    if (resolved === 'deny') {
      df.push(filterConfig.code);
    }
  }

  // Resolve columns
  let cols: '*' | string[];
  const allColCodes = menu.columns?.map((c) => c.code) ?? [];
  if (allColCodes.length === 0) {
    cols = '*';
  } else {
    const allowedCols: string[] = [];
    for (const colConfig of menu.columns ?? []) {
      const itemMode = record?.columns[colConfig.code];
      const resolved = resolveItemPermission(itemMode, baseIsAllow, colConfig.default);
      if (resolved === 'allow') {
        allowedCols.push(colConfig.code);
      }
    }
    cols = allowedCols.length === allColCodes.length ? '*' : allowedCols;
  }

  return { ops, df, cols };
}

// ── Main: build permission map ──────────────────────────────────────

/**
 * Builds a UserPermissionMap from database records + system configs.
 *
 * Authorization hierarchy:
 * - Role level (3 modes): deny_all / custom / allow_all
 * - Per-menu level (5 modes): per-menu override, 'inherit' resolves to config defaultMode
 * - Per-item level (3 modes): allow/inherit/deny for operations, data filters, columns
 *
 * Multi-role merge: union (most permissive wins for ops/cols, intersection for denied filters).
 *
 * @param records - role_menu_permissions rows for all roles of the user
 * @param systemConfigs - registered system configs
 * @param roleModeLookup - maps roleId → RoleMode for that role
 */
export function buildUserPermissionMap(
  records: RoleMenuPermissionRecord[],
  systemConfigs: SystemPermissionConfig[],
  roleModeLookup: Record<string, RoleMode> = {},
): UserPermissionMap {
  const menuLookup = buildMenuLookup(systemConfigs);

  // Group records by roleId
  const roleGrouped = new Map<string, RoleMenuPermissionRecord[]>();
  const allRoleIds = new Set<string>();

  for (const record of records) {
    const existing = roleGrouped.get(record.roleId) ?? [];
    existing.push(record);
    roleGrouped.set(record.roleId, existing);
    allRoleIds.add(record.roleId);
  }

  // Include roleIds from roleModeLookup that may have no records
  for (const roleId of Object.keys(roleModeLookup)) {
    allRoleIds.add(roleId);
  }

  // Build per-role permission maps
  const roleMaps: UserPermissionMap[] = [];

  for (const roleId of allRoleIds) {
    const roleMode: RoleMode = roleModeLookup[roleId] ?? 'custom';
    const roleRecords = roleGrouped.get(roleId) ?? [];
    const roleMap: UserPermissionMap = {};

    // Role-level shortcuts
    if (roleMode === 'deny_all') {
      // All menus denied — empty map
      roleMaps.push(roleMap);
      continue;
    }

    if (roleMode === 'allow_all') {
      // All menus fully accessible
      for (const [menuKey, entry] of menuLookup) {
        roleMap[menuKey] = buildFullAccessGrant(entry.menuConfig);
      }
      roleMaps.push(roleMap);
      continue;
    }

    // custom mode: each menu follows its record or config defaultMode
    const recordsByMenu = new Map<string, RoleMenuPermissionRecord>();
    for (const rec of roleRecords) {
      recordsByMenu.set(`${rec.systemCode}:${rec.menuCode}`, rec);
    }

    // Process each menu
    for (const [menuKey, entry] of menuLookup) {
      const record = recordsByMenu.get(menuKey);

      // Resolve menu mode from record or fall back to config default
      const effectiveMode = resolveMenuMode(
        record?.mode ?? 'inherit',
        entry.menuConfig,
      );

      if (effectiveMode === 'deny_all') {
        // Menu fully denied — not added to map
        continue;
      }

      if (effectiveMode === 'allow_all') {
        // Menu fully allowed
        roleMap[menuKey] = buildFullAccessGrant(entry.menuConfig);
        continue;
      }

      // grant_selected or revoke_selected — resolve per-item
      const grant = buildMenuGrant(effectiveMode, record, entry.menuConfig);
      if (grant) {
        roleMap[menuKey] = grant;
      }
    }

    roleMaps.push(roleMap);
  }

  // Merge all role maps (union = most permissive)
  return mergePermissions(roleMaps, systemConfigs);
}
