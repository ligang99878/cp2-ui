import { PrismaService } from '@pane/server-core';
import type { SystemPermissionConfig, UserPermissionMap } from '@pane/shared';
/**
 * 权限检查 Service（user-direct binding 版）。
 *
 * 职责：基于 IamUserMenuPermission（直接绑定到成员身份 membershipId）构建菜单权限映射。
 *
 * 与旧版（按 roleIds 查询 IamRoleMenuPermission）的差异：
 *  - 入参从 roleIds: string[] 改为 membershipId: string；
 *  - 查询源从 iamRoleMenuPermission 改为 iamUserMenuPermission（按 membershipId）；
 *  - 移除「角色 permissionMode allow_all 短路」逻辑；改为：若任一权限记录 mode='allow_all'，
 *    则视为该成员身份具备全权限（直接返回完整 UserPermissionMap）。
 *  - buildUserPermissionMap() 的调用与输出格式不变；其内部以 roleId 维度归并，
 *    本服务用 membershipId 作为合成 roleId 传入（适配既有引擎接口）。
 */
export declare class AuthPermissionService {
    private readonly prisma;
    private readonly systemConfigs;
    constructor(prisma: PrismaService, systemConfigs: SystemPermissionConfig[]);
    /**
     * 基于成员身份构建 UserPermissionMap。
     * @param membershipId 成员身份 ID（IamTenantMembership.id）
     */
    buildMenuPerms(membershipId: string): Promise<UserPermissionMap>;
}
//# sourceMappingURL=auth-permission.service.d.ts.map