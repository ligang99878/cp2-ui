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
export declare class IamUsersCrud {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private client;
    createUser(args: Prisma.IamUserCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser>;
    updateUser(args: Prisma.IamUserUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser>;
    createMembership(args: Prisma.IamTenantMembershipCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership>;
    updateMembership(args: Prisma.IamTenantMembershipUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership>;
    createMenuPermission(args: Prisma.IamUserMenuPermissionCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission>;
    updateMenuPermission(args: Prisma.IamUserMenuPermissionUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission>;
}
//# sourceMappingURL=iam-users-crud.helper.d.ts.map