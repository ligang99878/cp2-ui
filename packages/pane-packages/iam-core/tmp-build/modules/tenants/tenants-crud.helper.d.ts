import { PrismaService } from '@pane/server-core';
import type { IamTenantMembership, IamUser, IamUserMenuPermission, Prisma, Tenant } from '@prisma/client';
/**
 * 租户领域写操作封装
 *
 * 覆盖 Tenant / IamUser / IamTenantMembership / IamUserMenuPermission / TenantSetting 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 */
export declare class TenantsCrud {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private client;
    createTenant(args: Prisma.TenantCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Tenant>;
    createUser(args: Prisma.IamUserCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser>;
    updateUser(args: Prisma.IamUserUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUser>;
    createMembership(args: Prisma.IamTenantMembershipCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamTenantMembership>;
    createMenuPermission(args: Prisma.IamUserMenuPermissionCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamUserMenuPermission>;
    createSettingsMany(args: Prisma.TenantSettingCreateManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload>;
}
//# sourceMappingURL=tenants-crud.helper.d.ts.map