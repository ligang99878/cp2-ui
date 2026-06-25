/**
 * 单条「用户级菜单权限」保存项 DTO（user-level menu permission save item）。
 *
 * 与 SaveRoleMenuPermissionDto 形状保持一致 —— 用户级权限记录字段与
 * 角色级 (role-level) 一致，仅绑定主体不同（成员身份 membershipId 替代 roleId）。
 */
export declare class SaveUserMenuPermissionDto {
    systemCode: string;
    menuCode: string;
    mode?: string;
    operations?: Record<string, string>;
    dataFilters?: Record<string, string>;
    columns?: Record<string, string>;
}
/**
 * 批量保存用户菜单权限请求 DTO（batch save user menu permissions）。
 */
export declare class BatchSaveUserMenuPermissionsDto {
    tenantId: string;
    permissions: SaveUserMenuPermissionDto[];
}
//# sourceMappingURL=save-user-menu-permission.dto.d.ts.map