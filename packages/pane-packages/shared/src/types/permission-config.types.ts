// ---- Authorization mode types ----

/** Menu-level default mode (declared in system config) */
export type MenuDefaultMode = 'deny_all' | 'grant_selected' | 'revoke_selected' | 'allow_all';

/** Menu-level authorization mode (used in role assignment — adds 'inherit') */
export type MenuAuthMode = MenuDefaultMode | 'inherit';

/** Item-level default (declared in system config for operations/filters/columns) */
export type ItemDefault = 'allow' | 'deny';

/** Item-level authorization mode (used in role assignment — adds 'inherit') */
export type ItemAuthMode = ItemDefault | 'inherit';

// ---- Configuration file types (define "what can be configured") ----

/** System configuration (one per independently deployed system) */
export interface SystemPermissionConfig {
  code: string;
  name: string;
  version: string;
  menus: MenuConfig[];
}

/** Menu configuration */
export interface MenuConfig {
  code: string;
  name: string;
  path?: string;
  icon?: string;
  parentCode?: string;
  sortOrder?: number;
  /** Which role scope this menu is intended for: platform, tenant, or partner. Defaults to 'tenant'. */
  audience?: 'platform' | 'tenant' | 'partner';
  /** Default authorization mode when role assignment uses 'inherit' */
  defaultMode?: MenuDefaultMode;
  operations: OperationConfig[];
  dataFilters?: DataFilterConfig[];
  columns?: ColumnConfig[];
  /** API resource identifiers required by this menu's operations */
  requires?: string[];
}

/** Operation configuration */
export interface OperationConfig {
  code: string;
  name: string;
  /** 'menu' = standard menu operation, 'field' = sensitive field access control */
  type?: 'menu' | 'field';
  description?: string;
  /** Default permission when role assignment uses 'inherit' */
  default?: ItemDefault;
  /** API resource identifiers required by this specific operation */
  requires?: string[];
}

/**
 * Data filter configuration.
 *
 * Each filter describes a data boundary (e.g. "可见他人数据").
 * - allow: no filtering applied (user can see that data)
 * - deny: WHERE clause applied (data is filtered out)
 */
export interface DataFilterConfig {
  code: string;
  name: string;
  description?: string;
  /** Default permission when role assignment uses 'inherit' */
  default?: ItemDefault;
}

/** Column configuration */
export interface ColumnConfig {
  code: string;
  name: string;
  sensitive?: boolean;
  /** Default permission when role assignment uses 'inherit' */
  default?: ItemDefault;
}

// ---- JWT permission transport types ----

/** Effective permissions for one menu (stored in JWT) */
export interface MenuPermissionGrant {
  /** Allowed operation codes */
  ops: string[];
  /** DENIED data filter codes — these filters' WHERE clauses will be applied */
  df: string[];
  /** Allowed column codes, or '*' for all */
  cols: '*' | string[];
}

/** Full user permission map (JWT.menuPerms), key = "systemCode:menuCode" */
export type UserPermissionMap = Record<string, MenuPermissionGrant>;
