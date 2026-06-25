import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { IamTenantMembership, IamUser, IamUserMenuPermission, Prisma } from '@prisma/client';

/**
 * IAM 用户领域写操作封装
 *
 * 覆盖 IamUser / IamTenantMembership / IamUserMenuPermission 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 *
 * 共享于 users.service.ts / super-admins.service.ts / iam-integration.service.ts。
 */
@Injectable()
export class IamUsersCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ── IamUser ──────────────────────────────────────────────

  createUser(args: Prisma.IamUserCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser> {
    return this.client(tx).iamUser.create(args);
  }

  updateUser(args: Prisma.IamUserUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser> {
    return this.client(tx).iamUser.update(args);
  }

  // ── IamTenantMembership ─────────────────────────────────

  createMembership(args: Prisma.IamTenantMembershipCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership> {
    return this.client(tx).iamTenantMembership.create(args);
  }

  updateMembership(args: Prisma.IamTenantMembershipUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership> {
    return this.client(tx).iamTenantMembership.update(args);
  }

  // ── IamUserMenuPermission ────────────────────────────────

  createMenuPermission(args: Prisma.IamUserMenuPermissionCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission> {
    return this.client(tx).iamUserMenuPermission.create(args);
  }

  updateMenuPermission(args: Prisma.IamUserMenuPermissionUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission> {
    return this.client(tx).iamUserMenuPermission.update(args);
  }
}
