import type { RequestUser } from '@pane/server-core';
import { UserMenuPermissionsService } from './user-menu-permissions.service';
import { BatchSaveUserMenuPermissionsDto } from './dto/save-user-menu-permission.dto';
/**
 * 用户菜单权限 Controller（user-level menu permission controller）。
 *
 * 路由前缀：users（与 UsersController 一致），实际路径示例：
 *   GET  /mdm/users/:membershipId/menu-permissions   —— 查询用户菜单权限
 *   POST /mdm/users/:membershipId/menu-permissions   —— 批量保存用户菜单权限
 *
 * 系统权限配置目录（system-configs catalog）由独立 Controller 暴露在 /mdm/system-configs。
 */
export declare class UserMenuPermissionsController {
    private service;
    constructor(service: UserMenuPermissionsService);
    /**
     * GET /users/:membershipId/menu-permissions
     * 返回某成员身份（membership）下的全部菜单权限配置。
     */
    findByMembership(membershipId: string, user: RequestUser): Promise<{
        id: string;
        systemCode: string;
        menuCode: string;
        mode: string;
        operations: Record<string, unknown>;
        dataFilters: Record<string, unknown>;
        columns: Record<string, unknown>;
    }[]>;
    /**
     * POST /users/:membershipId/menu-permissions
     * 批量替换某成员身份的菜单权限。
     */
    batchSave(membershipId: string, dto: BatchSaveUserMenuPermissionsDto, user: RequestUser): Promise<{
        id: string;
        systemCode: string;
        menuCode: string;
        mode: string;
        operations: Record<string, unknown>;
        dataFilters: Record<string, unknown>;
        columns: Record<string, unknown>;
    }[]>;
}
/**
 * 系统权限配置目录 Controller（system permission configs catalog）。
 *
 * 独立 Controller，路径：GET /mdm/system-configs。返回所有已注册的系统权限
 * 配置项（菜单 / 操作 / 过滤器 / 列），供前端权限编辑器使用。
 */
export declare class SystemConfigsController {
    private service;
    constructor(service: UserMenuPermissionsService);
    /**
     * GET /system-configs
     * 返回系统权限配置目录。
     */
    getSystemConfigs(): import("@pane/shared").SystemPermissionConfig[];
}
//# sourceMappingURL=user-menu-permissions.controller.d.ts.map