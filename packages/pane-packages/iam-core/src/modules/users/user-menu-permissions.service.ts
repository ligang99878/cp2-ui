import { Injectable, Inject, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import { SYSTEM_CONFIGS_TOKEN } from '@pane/permission-engine';
import type { SystemPermissionConfig } from '@pane/shared';
import type { Prisma } from '@prisma/client';
import type Redis from 'ioredis';
import type { RequestUser } from '@pane/server-core';
import { REDIS_CLIENT } from '../../redis';
import type { SaveUserMenuPermissionDto } from './dto/save-user-menu-permission.dto';
import { UserMenuPermissionsCrud } from './user-menu-permissions-crud.helper';


const Membership_not_found = 'Membership not found';
/** API 权限查询缓存 key 前缀（与 UsersService 保持一致） */
const API_PERMISSIONS_KEY_PREFIX = 'iam:api-permissions:';
/**
 * 用户菜单权限服务（user-level menu permission service）。
 *
 * 职责：直接绑定到 IamTenantMembership（成员身份 membershipId）的菜单/操作/行过滤/列过滤
 * 配置 CRUD（绕过角色，按用户细粒度授权）。形状与 RoleMenuPermissionsService 对齐，
 * 仅将 roleId 替换为 membershipId。
 */
@Injectable()
export class UserMenuPermissionsService {
  private readonly logger = new Logger(UserMenuPermissionsService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(SYSTEM_CONFIGS_TOKEN)
    private systemConfigs: SystemPermissionConfig[],
    private crud: UserMenuPermissionsCrud,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  /**
   * 返回所有已注册的系统权限配置目录（system permission configs：菜单 / 操作 / 过滤器 / 列）。
   */
  getSystemConfigs() {
    return this.systemConfigs;
  }

  /**
   * 查询某个成员身份（membership）的全部菜单权限。
   */
  async findByMembership(membershipId: string, caller?: RequestUser) {
    if (caller) {
      await this.validatePermissionScope(caller, membershipId);
    }

    const membership = await this.prisma.iamTenantMembership.findUnique({
      where: { id: membershipId, isDeleted: false },
    });
    if (!membership) {
      throw new NotFoundException(Membership_not_found);
    }

    const records = await this.prisma.iamUserMenuPermission.findMany({
      where: { membershipId, isDeleted: false },
      orderBy: [{ systemCode: 'asc' }, { menuCode: 'asc' }],
      take: 500,
    });

    return records.map((r: (typeof records)[0]) => ({
      id: r.id,
      systemCode: r.systemCode,
      menuCode: r.menuCode,
      mode: r.mode || 'inherit',
      operations: (r.operations ?? {}) as Record<string, unknown>,
      dataFilters: (r.dataFilters ?? {}) as Record<string, unknown>,
      columns: (r.columns ?? {}) as Record<string, unknown>,
    }));
  }

  /**
   * 批量保存（替换）成员身份的菜单权限。
   * 事务内：先软删除旧记录（按 membershipId），再批量创建新记录。
   */
  async batchSave(
    membershipId: string,
    tenantId: string,
    permissions: SaveUserMenuPermissionDto[],
    caller?: RequestUser,
  ) {
    if (caller) {
      await this.validatePermissionScope(caller, membershipId);
    }

    const membership = await this.prisma.iamTenantMembership.findUnique({
      where: { id: membershipId, isDeleted: false },
    });
    if (!membership) {
      throw new NotFoundException(Membership_not_found);
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 硬删除旧记录：表存在唯一约束 @@unique([membershipId, systemCode, menuCode])，
      // 软删除（is_deleted=true）会与新插入行冲突。与 RoleMenuPermissionsService.batchSave 保持一致。
      await this.crud.deleteManyIamUserMenuPermissions({
        where: { membershipId },
      }, tx);

      if (permissions.length > 0) {
        await this.crud.createManyIamUserMenuPermissions({
          data: permissions.map((p) => ({
            tenantId,
            membershipId,
            systemCode: p.systemCode,
            menuCode: p.menuCode,
            mode: p.mode || 'inherit',
            operations: JSON.stringify(p.operations || {}),
            dataFilters: JSON.stringify(p.dataFilters || {}),
            columns: JSON.stringify(p.columns || {}),
          })),
        }, tx);
      }
    });

    // 事务成功后主动失效该用户的 API 权限缓存（失败仅 log warn，不影响业务流程）
    try {
      await this.redis.del(`${API_PERMISSIONS_KEY_PREFIX}${membership.userId}`);
    } catch (err) {
      this.logger.warn(
        `batchSave(): redis del failed, api permission cache may be stale`,
        { userId: membership.userId, membershipId, error: (err as Error).message },
      );
    }

    return this.findByMembership(membershipId);
  }

  /**
   * 校验调用方是否有权限操作目标 membership 的菜单权限。
   *
   * 规则：
   * - 平台超管（platform_admin）：只能管理 admin 级别用户（platform_admin / tenant_admin / partner_admin）
   * - 租户超管（tenant_admin）：只能管理同租户下的 regular 用户
   * - 其他：拒绝访问
   */
  private async validatePermissionScope(caller: RequestUser, targetMembershipId: string) {
    const callerUser = await this.prisma.iamUser.findUnique({
      where: { id: caller.id, isDeleted: false },
      select: { userNature: true },
    });
    if (!callerUser) {
      throw new ForbiddenException('Caller user not found');
    }

    const targetMembership = await this.prisma.iamTenantMembership.findUnique({
      where: { id: targetMembershipId, isDeleted: false },
      include: { user: { select: { userNature: true } } },
    });
    if (!targetMembership) {
      throw new NotFoundException(Membership_not_found);
    }

    const callerNature = callerUser.userNature;
    const targetNature = targetMembership.user.userNature;

    if (callerNature === 'platform_admin') {
      if (!['platform_admin', 'tenant_admin', 'partner_admin'].includes(targetNature)) {
        throw new ForbiddenException('Platform admin can only manage admin-level users');
      }
    } else if (callerNature === 'tenant_admin') {
      if (targetMembership.tenantId !== caller.tenantId || targetNature !== 'regular') {
        throw new ForbiddenException('Tenant admin can only manage regular users in the same tenant');
      }
    } else {
      throw new ForbiddenException('Insufficient permission scope');
    }
  }
}
