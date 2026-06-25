"use strict";
/**
 * IAM domain shared constants.
 * Inlined from the original @pane-iam/shared package for modular monolith integration.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_SCOPE_COLORS = exports.SUPER_ADMIN_PERMISSIONS = exports.ROLE_SCOPE_LABELS = exports.ROLE_SCOPES = exports.DEFAULT_ROLES = exports.PERMISSION_MODULES = exports.PERMISSIONS = exports.PLATFORM_TENANT_ID = void 0;
/**
 * 平台租户 ID（ULID 格式，26 字符）
 *
 * 用于物理表的 tenant_id 字段（VarChar(26)）。
 * 所有平台级主数据均归属于此租户。
 *
 * 注意：这不是 IAM 系统中的组织 ID，两者是不同系统的不同标识。
 * 原位置：apps/server/src/common/constants.ts，迁入 iam-core 以解除对 apps/server 内部路径的依赖。
 */
exports.PLATFORM_TENANT_ID = '00000000000000000000000001';
exports.PERMISSIONS = {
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
};
exports.PERMISSION_MODULES = ['users', 'roles', 'memberships'];
exports.DEFAULT_ROLES = {
    SUPER_ADMIN: 'Super Admin',
    ADMIN: 'Admin',
    VIEWER: 'Viewer',
};
exports.ROLE_SCOPES = {
    PLATFORM: 'platform',
    TENANT: 'tenant',
    PARTNER: 'partner',
};
exports.ROLE_SCOPE_LABELS = {
    platform: '平台',
    tenant: '租户',
    partner: '合作伙伴',
};
exports.SUPER_ADMIN_PERMISSIONS = {
    MANAGE: 'super-admin:manage',
    MEMBER_MANAGE: 'super-admin:member-manage',
};
exports.ROLE_SCOPE_COLORS = {
    platform: 'purple',
    tenant: 'blue',
    partner: 'green',
};
//# sourceMappingURL=constants.js.map