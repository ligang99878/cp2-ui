import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { Prisma } from '@prisma/client';

/**
 * IAM 域用户菜单权限（IamUserMenuPermission）写操作的 CRUD 辅助类。
 *
 * 设计目的：
 * - 集中封装用户菜单权限相关的 Prisma 写操作
 * - 类名包含 "Crud"，使 @mdm/no-direct-prisma-write 规则识别本类为合法的写入承载点
 * - 由 UserMenuPermissionsService 通过 DI 调用
 *
 * 注意：本类只负责"写"的封装，不承担业务校验 / 事务编排，业务逻辑仍归属调用方 Service。
 */
@Injectable()
export class UserMenuPermissionsCrud {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 通用客户端选择器：传入事务句柄则使用事务，否则使用 PrismaService。
   */
  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ────────────────────────────── IamUserMenuPermission ────────────────

  /** 批量删除用户菜单权限记录。 */
  deleteManyIamUserMenuPermissions(args: Prisma.IamUserMenuPermissionDeleteManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload> {
    return this.client(tx).iamUserMenuPermission.deleteMany(args);
  }

  /** 批量创建用户菜单权限记录。 */
  createManyIamUserMenuPermissions(args: Prisma.IamUserMenuPermissionCreateManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload> {
    return this.client(tx).iamUserMenuPermission.createMany(args);
  }
}
