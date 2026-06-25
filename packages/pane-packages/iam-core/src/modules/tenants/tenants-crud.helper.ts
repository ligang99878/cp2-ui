import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { IamTenantMembership, IamUser, IamUserMenuPermission, Prisma, Tenant } from '@prisma/client';

/**
 * 租户领域写操作封装
 *
 * 覆盖 Tenant / IamUser / IamTenantMembership / IamUserMenuPermission / TenantSetting 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 */
@Injectable()
export class TenantsCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ── Tenant ───────────────────────────────────────────────

  createTenant(args: Prisma.TenantCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Tenant> {
    return this.client(tx).tenant.create(args);
  }

  // ── IamUser (事务内创建租户管理员) ─────────────────────

  createUser(args: Prisma.IamUserCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser> {
    return this.client(tx).iamUser.create(args);
  }

  updateUser(args: Prisma.IamUserUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser> {
    return this.client(tx).iamUser.update(args);
  }

  // ── IamTenantMembership ──────────────────────────────────

  createMembership(args: Prisma.IamTenantMembershipCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership> {
    return this.client(tx).iamTenantMembership.create(args);
  }

  // ── IamUserMenuPermission ────────────────────────────────

  createMenuPermission(args: Prisma.IamUserMenuPermissionCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission> {
    return this.client(tx).iamUserMenuPermission.create(args);
  }

  // ── TenantSetting ────────────────────────────────────────

  createSettingsMany(args: Prisma.TenantSettingCreateManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload> {
    return this.client(tx).tenantSetting.createMany(args);
  }
}
