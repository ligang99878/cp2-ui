import { PrismaService } from '@pane/server-core';
import type { IamRefreshToken, Prisma } from '@prisma/client';
/**
 * 认证领域写操作封装
 *
 * 覆盖 IamRefreshToken 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 */
export declare class AuthCrud {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private client;
    createRefreshToken(args: Prisma.IamRefreshTokenCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamRefreshToken>;
    /**
     * 撤销单条 Refresh Token（isRevoked=true，保留审计轨迹）
     * 替代物理删除，满足铁律 #9：禁止物理删除以保留审计轨迹。
     */
    revokeRefreshToken(args: Prisma.IamRefreshTokenUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamRefreshToken>;
    revokeRefreshTokens(args: Prisma.IamRefreshTokenUpdateManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload>;
}
//# sourceMappingURL=auth-crud.helper.d.ts.map