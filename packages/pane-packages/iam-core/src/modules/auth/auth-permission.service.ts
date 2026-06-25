import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import {
  buildUserPermissionMap,
  SYSTEM_CONFIGS_TOKEN,
  type RoleMenuPermissionRecord,
  type RoleMode,
} from '@pane/permission-engine';
import type { SystemPermissionConfig, UserPermissionMap, MenuAuthMode, ItemAuthMode } from '@pane/shared';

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
@Injectable()
export class AuthPermissionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SYSTEM_CONFIGS_TOKEN)
    private readonly systemConfigs: SystemPermissionConfig[],
  ) {}

  /**
   * 基于成员身份构建 UserPermissionMap。
   * @param membershipId 成员身份 ID（IamTenantMembership.id）
   */
  async buildMenuPerms(membershipId: string): Promise<UserPermissionMap> {
    if (!membershipId) return {};

    // 查询该成员身份的全部用户级菜单权限记录
     
    const records = await this.prisma.iamUserMenuPermission.findMany({
      where: { membershipId, isDeleted: false },
    });

    // 短路：任一记录声明 mode='allow_all' → 视为全权限（替代原角色 permissionMode 短路）。
    // 与超级管理员的「{ systemCode: '*', menuCode: '*', mode: 'allow_all' }」种子记录配套。
    const hasAllowAll = records.some((rec) => rec.mode === 'allow_all');
    if (hasAllowAll) {
      // 借助 buildUserPermissionMap 的 roleModeLookup='allow_all' 路径构造完整全权限映射，
      // 输出格式保持不变。合成 roleId 使用 membershipId。
      const allowAllLookup: Record<string, RoleMode> = { [membershipId]: 'allow_all' };
      return buildUserPermissionMap([], this.systemConfigs, allowAllLookup);
    }

    if (records.length === 0) return {};

    // 将用户级记录适配为引擎所需的 RoleMenuPermissionRecord 形状：
    // 用 membershipId 充当 roleId（合成键），mode 走 custom 路径，逐菜单解析。
    const permRecords: RoleMenuPermissionRecord[] = records.map((rec) => ({
      roleId: membershipId,
      systemCode: rec.systemCode,
      menuCode: rec.menuCode,
      mode: migrateMenuMode(rec.mode) as MenuAuthMode,
      operations: (rec.operations ?? {}) as Record<string, ItemAuthMode>,
      dataFilters: (rec.dataFilters ?? {}) as Record<string, ItemAuthMode>,
      columns: (rec.columns ?? {}) as Record<string, ItemAuthMode>,
    }));

    const roleModeLookup: Record<string, RoleMode> = { [membershipId]: 'custom' };
    return buildUserPermissionMap(permRecords, this.systemConfigs, roleModeLookup);
  }
}

/** 兼容旧菜单 mode 取值（map old menu mode values to new ones） */
function migrateMenuMode(mode: string | null | undefined): string {
  if (!mode) return 'inherit';
  if (mode === 'allow') return 'grant_selected';
  if (mode === 'deny') return 'revoke_selected';
  return mode;
}

