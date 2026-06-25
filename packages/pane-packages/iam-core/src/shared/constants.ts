/**
 * IAM domain shared constants.
 * Inlined from the original @pane-iam/shared package for modular monolith integration.
 */

/**
 * 平台租户 ID（ULID 格式，26 字符）
 *
 * 用于物理表的 tenant_id 字段（VarChar(26)）。
 * 所有平台级主数据均归属于此租户。
 *
 * 注意：这不是 IAM 系统中的组织 ID，两者是不同系统的不同标识。
 * 原位置：apps/server/src/common/constants.ts，迁入 iam-core 以解除对 apps/server 内部路径的依赖。
 */
export const PLATFORM_TENANT_ID = '00000000000000000000000001';

export const PERMISSIONS = {
  // Users
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  // Roles
  ROLE_CREATE: 'role:create',
  ROLE_READ: 'role:read',
  ROLE_UPDATE: 'role:update',
  ROLE_DELETE: 'role:delete',

  // Memberships
  MEMBERSHIP_CREATE: 'membership:create',
  MEMBERSHIP_READ: 'membership:read',
  MEMBERSHIP_UPDATE: 'membership:update',
  MEMBERSHIP_DELETE: 'membership:delete',

  // Operation Logs
  OPERATION_LOG_READ: 'operation-log:read',

  // Tenant Settings
  TENANT_SETTING_READ: 'mdm:tenant-setting:read',
  TENANT_SETTING_UPDATE: 'mdm:tenant-setting:update',

  // Tenant Subscriptions
  TENANT_SUBSCRIPTION_READ: 'mdm:tenant-subscription:read',
  TENANT_SUBSCRIPTION_UPDATE: 'mdm:tenant-subscription:update',

  // Tenant Notifications
  TENANT_NOTIFICATION_READ: 'mdm:tenant-notification:read',
  TENANT_NOTIFICATION_UPDATE: 'mdm:tenant-notification:update',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_MODULES = ['users', 'roles', 'memberships'] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];

export const DEFAULT_ROLES = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  VIEWER: 'Viewer',
} as const;

export type DefaultRoleName = (typeof DEFAULT_ROLES)[keyof typeof DEFAULT_ROLES];

export const ROLE_SCOPES = {
  PLATFORM: 'platform',
  TENANT: 'tenant',
  PARTNER: 'partner',
} as const;

export type RoleScope = (typeof ROLE_SCOPES)[keyof typeof ROLE_SCOPES];

export const ROLE_SCOPE_LABELS: Record<string, string> = {
  platform: '平台',
  tenant: '租户',
  partner: '合作伙伴',
};

export const SUPER_ADMIN_PERMISSIONS = {
  MANAGE: 'super-admin:manage',
  MEMBER_MANAGE: 'super-admin:member-manage',
} as const;

export type SuperAdminPermissionKey = (typeof SUPER_ADMIN_PERMISSIONS)[keyof typeof SUPER_ADMIN_PERMISSIONS];

export const ROLE_SCOPE_COLORS: Record<string, string> = {
  platform: 'purple',
  tenant: 'blue',
  partner: 'green',
};

