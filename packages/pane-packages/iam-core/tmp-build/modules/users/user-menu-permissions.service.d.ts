import { PrismaService } from '@pane/server-core';
import type { SystemPermissionConfig } from '@pane/shared';
import type Redis from 'ioredis';
import type { RequestUser } from '@pane/server-core';
import type { SaveUserMenuPermissionDto } from './dto/save-user-menu-permission.dto';
import { UserMenuPermissionsCrud } from './user-menu-permissions-crud.helper';
/**
 * 用户菜单权限服务（user-level menu permission service）。
 *
 * 职责：直接绑定到 IamTenantMembership（成员身份 membershipId）的菜单/操作/行过滤/列过滤
 * 配置 CRUD（绕过角色，按用户细粒度授权）。形状与 RoleMenuPermissionsService 对齐，
 * 仅将 roleId 替换为 membershipId。
 */
export declare class UserMenuPermissionsService {
    private prisma;
    private systemConfigs;
    private crud;
    private readonly redis;
    private readonly logger;
    constructor(prisma: PrismaService, systemConfigs: SystemPermissionConfig[], crud: UserMenuPermissionsCrud, redis: Redis);
    /**
     * 返回所有已注册的系统权限配置目录（system permission configs：菜单 / 操作 / 过滤器 / 列）。
     */
    getSystemConfigs(): SystemPermissionConfig[];
    /**
     * 查询某个成员身份（membership）的全部菜单权限。
     */
    findByMembership(membershipId: string, caller?: RequestUser): Promise<{
        id: string;
        systemCode: string;
        menuCode: string;
        mode: string;
        operations: Record<string, unknown>;
        dataFilters: Record<string, unknown>;
        columns: Record<string, unknown>;
    }[]>;
    /**
     * 批量保存（替换）成员身份的菜单权限。
     * 事务内：先软删除旧记录（按 membershipId），再批量创建新记录。
     */
    batchSave(membershipId: string, tenantId: string, permissions: SaveUserMenuPermissionDto[], caller?: RequestUser): Promise<{
        id: string;
        systemCode: string;
        menuCode: string;
        mode: string;
        operations: Record<string, unknown>;
        dataFilters: Record<string, unknown>;
        columns: Record<string, unknown>;
    }[]>;
    /**
     * 校验调用方是否有权限操作目标 membership 的菜单权限。
     *
     * 规则：
     * - 平台超管（platform_admin）：只能管理 admin 级别用户（platform_admin / tenant_admin / partner_admin）
     * - 租户超管（tenant_admin）：只能管理同租户下的 regular 用户
     * - 其他：拒绝访问
     */
    private validatePermissionScope;
}
//# sourceMappingURL=user-menu-permissions.service.d.ts.map