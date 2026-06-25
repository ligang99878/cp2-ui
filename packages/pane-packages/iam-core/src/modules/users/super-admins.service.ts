import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { PaginatedResponse } from '@pane/server-core';
import * as bcrypt from 'bcryptjs';
import { ROLE_SCOPES } from '../../shared';
import { type CreateSuperAdminDto } from './dto/create-super-admin.dto';
import { type UpdateSuperAdminDto } from './dto/update-super-admin.dto';
import { type CreateMemberDto } from './dto/create-member.dto';
import { AuthTokenService } from '../auth/auth-token.service';
import { IamUsersCrud } from './iam-users-crud.helper';

/**
 * 管理员 nature 值列表（替代原 ADMIN_ROLE_CODES 角色判定）
 */
const ADMIN_NATURES = ['platform_admin', 'tenant_admin', 'partner_admin'] as const;

/**
 * 管理员 nature → 中文标签（前端 roles.name 兼容映射）
 */
const ADMIN_NATURE_LABELS: Record<string, string> = {
  platform_admin: '平台超管',
  tenant_admin: '租户超管',
  partner_admin: '合作伙伴超管',
};

/**
 * 超级管理员管理服务
 *
 * 管理平台/租户/合作伙伴级超级管理员账户的 CRUD 操作。
 * 遵循 User-First 模型：IamUser.userNature 字段区分管理员类型，
 * 权限通过 IamUserMenuPermission 直接绑定 membership。
 */
@Injectable()
export class SuperAdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: AuthTokenService,
    private readonly usersCrud: IamUsersCrud,
  ) {}

  async findAll(query: {
    page?: number;
    pageSize?: number;
    scope?: string;
  } = {}): Promise<PaginatedResponse> {
    const page = Number(query.page) || 1;
    const pageSize = Number(query.pageSize) || 20;
    const skip = (page - 1) * pageSize;

    // 超管身份由 userNature 字段判定（platform_admin / tenant_admin / partner_admin），
    // 替代原 memberships -> memberRoles -> role 关联过滤。
    const where: Record<string, unknown> = {
      isDeleted: false,
      userNature: query.scope
        ? `${query.scope}_admin`
        : { in: [...ADMIN_NATURES] },
    };

    const [users, total] = await Promise.all([
      this.prisma.iamUser.findMany({
        where,
        skip,
        take: pageSize,
        select: {
          id: true,
          username: true,
          realName: true,
          phone: true,
          email: true,
          status: true,
          userNature: true,
          createdAt: true,
          lastLoginAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.iamUser.count({ where }),
    ]);

    // 从 userNature 推导 roles 字段（兼容前端响应格式）
    const data = users.map((user) => ({
      ...user,
      roles: [{
        scope: user.userNature.replace('_admin', ''),
        name: ADMIN_NATURE_LABELS[user.userNature] ?? user.userNature,
      }],
    }));

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.iamUser.findFirst({
      where: { id, isDeleted: false },
      select: {
        id: true,
        username: true,
        realName: true,
        phone: true,
        email: true,
        status: true,
        userNature: true,
        createdAt: true,
        lastLoginAt: true,
      },
    });
    if (!user) throw new NotFoundException('超级管理员不存在');
    return user;
  }

  /**
   * 判定指定用户是否为平台超管（userNature = 'platform_admin'）。
   * 平台超管为系统预置，禁止通过 API 修改角色或禁用。
   */
  private async isPlatformSuperAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.iamUser.findFirst({
      where: { id: userId, userNature: 'platform_admin', isDeleted: false },
      select: { id: true },
    });
    return Boolean(user);
  }

  async create(dto: CreateSuperAdminDto) {
    // 1. 平台超管为系统预置，禁止通过 API 创建
    if (dto.scope === ROLE_SCOPES.PLATFORM) {
      throw new BadRequestException('平台超管为系统预置，不可通过 API 创建');
    }

    // 2. 非平台身份必须提供 tenantId（DTO 层 ValidateIf 已校验，此处兜底）
    if (!dto.tenantId) {
      throw new BadRequestException('非平台身份必须提供 tenantId');
    }
    const targetTenantId = dto.tenantId;

    // 3. 根据 scope 设置 userNature
    const userNature = `${dto.scope}_admin` as const;

    const passwordHash = await bcrypt.hash(dto.password, 10);

    // 4. 原子创建 IamUser + IamTenantMembership（不再嵌套 memberRoles）
     
    const created = await this.usersCrud.createUser({
      data: {
        username: dto.username,
        realName: dto.realName,
        phone: dto.phone,
        email: dto.email,
        passwordHash,
        status: 'active',
        userNature,
        memberships: {
          create: {
            tenantId: targetTenantId,
            sourceType: 'employee',
            displayName: dto.realName ?? dto.username,
            status: 'active',
          },
        },
      },
      select: {
        id: true,
        username: true,
        realName: true,
        status: true,
        userNature: true,
        memberships: {
          where: { isDeleted: false },
          select: { id: true, tenantId: true },
        },
      },
    });

    // 5. 超管额外写入一条「IamUserMenuPermission allow_all」记录，确保走新路径也获得全权限。
    // 与 AuthPermissionService.buildMenuPerms 的 allow_all 短路逻辑配套。
    const newMembership = (created as typeof created & { memberships?: { id: string; tenantId: string }[] }).memberships?.[0];
    if (newMembership) {
       
      await this.usersCrud.createMenuPermission({
        data: {
          tenantId: targetTenantId,
          membershipId: newMembership.id,
          systemCode: '*',
          menuCode: '*',
          mode: 'allow_all',
        },
      });
    }

    // 返回原始字段集（保持与旧契约一致）—— 仅去除 memberships 嵌套字段
    return {
      id: created.id,
      username: created.username,
      realName: created.realName,
      status: created.status,
      userNature: created.userNature,
    };
  }

   
  async update(id: string, dto: UpdateSuperAdminDto) {
    await this.findOne(id);

    // 平台超管仅允许更新基本字段（不可变更身份类型）
    const data: Record<string, unknown> = {};
    if (dto.realName !== undefined) data.realName = dto.realName;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.username !== undefined) data.username = dto.username;
    if (dto.password !== undefined) {
      data.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    // 超管类型（scope）不可变更，权限通过 IamUserMenuPermission 管理，update 仅处理基本字段
     
    return this.usersCrud.updateUser({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        realName: true,
        status: true,
        userNature: true,
      },
    });
  }

  async disable(id: string) {
    await this.findOne(id);
    // 平台超管禁止禁用（系统预置账户）
    if (await this.isPlatformSuperAdmin(id)) {
      throw new BadRequestException('平台超管为系统预置，不可禁用');
    }
     
    const result = await this.usersCrud.updateUser({
      where: { id },
      data: { status: 'disabled' },
      select: { id: true, username: true, status: true },
    });

    // Revoke all sessions for disabled user (refresh tokens + active JWTs)
    await this.tokenService.revokeAllForUser(id);

    return result;
  }

  async findMembers(superAdminId: string) {
    await this.findOne(superAdminId);
    // 语义：返回该超管所创建的关联用户（createdByUserId = superAdminId），
    // 而非超管自身的 membership。每个用户携带其 membership 基本信息。
     
    return this.prisma.iamUser.findMany({
      where: {
        createdByUserId: superAdminId,
        isDeleted: false,
      },
      include: {
        memberships: {
          where: { isDeleted: false },
          select: { id: true, tenantId: true, displayName: true, status: true },
        },
      },
    });
  }

  async createMember(superAdminId: string, dto: CreateMemberDto) {
    await this.findOne(superAdminId);

    // 1. 从超管自身的 Membership 读取 tenantId（继承超管所属租户）
    const adminMembership = await this.prisma.iamTenantMembership.findFirst({
      where: { userId: superAdminId, isDeleted: false },
      select: { tenantId: true },
    });
    if (!adminMembership) {
      throw new NotFoundException('超管未关联任何成员身份，无法创建下属成员');
    }
    const targetTenantId = adminMembership.tenantId;

    const passwordHash = await bcrypt.hash(dto.password, 10);

    // 2. 创建 User(regular) + Membership（不再嵌套 memberRoles，权限由管理员后续通过 IamUserMenuPermission 配置）
     
    return this.usersCrud.createUser({
      data: {
        username: dto.username,
        realName: dto.realName,
        phone: dto.phone,
        email: dto.email,
        passwordHash,
        status: 'active',
        userNature: 'regular',
        createdByUserId: superAdminId,
        memberships: {
          create: {
            tenantId: targetTenantId,
            sourceType: 'employee',
            displayName: dto.realName ?? dto.username,
            status: 'active',
            createdBy: superAdminId,
          },
        },
      },
      select: {
        id: true,
        username: true,
        realName: true,
        status: true,
        userNature: true,
      },
    });
  }
}

