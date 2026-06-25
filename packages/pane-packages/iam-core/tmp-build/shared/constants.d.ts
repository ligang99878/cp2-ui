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
export declare const PLATFORM_TENANT_ID = "00000000000000000000000001";
export declare const PERMISSIONS: {
    readonly USER_CREATE: "user:create";
    readonly USER_READ: "user:read";
    readonly USER_UPDATE: "user:update";
    readonly USER_DELETE: "user:delete";
    readonly ROLE_CREATE: "role:create";
    readonly ROLE_READ: "role:read";
    readonly ROLE_UPDATE: "role:update";
    readonly ROLE_DELETE: "role:delete";
    readonly MEMBERSHIP_CREATE: "membership:create";
    readonly MEMBERSHIP_READ: "membership:read";
    readonly MEMBERSHIP_UPDATE: "membership:update";
    readonly MEMBERSHIP_DELETE: "membership:delete";
    readonly OPERATION_LOG_READ: "operation-log:read";
    readonly TENANT_SETTING_READ: "mdm:tenant-setting:read";
    readonly TENANT_SETTING_UPDATE: "mdm:tenant-setting:update";
    readonly TENANT_SUBSCRIPTION_READ: "mdm:tenant-subscription:read";
    readonly TENANT_SUBSCRIPTION_UPDATE: "mdm:tenant-subscription:update";
    readonly TENANT_NOTIFICATION_READ: "mdm:tenant-notification:read";
    readonly TENANT_NOTIFICATION_UPDATE: "mdm:tenant-notification:update";
};
export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
export declare const PERMISSION_MODULES: readonly ["users", "roles", "memberships"];
export type PermissionModule = (typeof PERMISSION_MODULES)[number];
export declare const DEFAULT_ROLES: {
    readonly SUPER_ADMIN: "Super Admin";
    readonly ADMIN: "Admin";
    readonly VIEWER: "Viewer";
};
export type DefaultRoleName = (typeof DEFAULT_ROLES)[keyof typeof DEFAULT_ROLES];
export declare const ROLE_SCOPES: {
    readonly PLATFORM: "platform";
    readonly TENANT: "tenant";
    readonly PARTNER: "partner";
};
export type RoleScope = (typeof ROLE_SCOPES)[keyof typeof ROLE_SCOPES];
export declare const ROLE_SCOPE_LABELS: Record<string, string>;
export declare const SUPER_ADMIN_PERMISSIONS: {
    readonly MANAGE: "super-admin:manage";
    readonly MEMBER_MANAGE: "super-admin:member-manage";
};
export type SuperAdminPermissionKey = (typeof SUPER_ADMIN_PERMISSIONS)[keyof typeof SUPER_ADMIN_PERMISSIONS];
export declare const ROLE_SCOPE_COLORS: Record<string, string>;
//# sourceMappingURL=constants.d.ts.map