import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { IamRefreshToken, Prisma } from '@prisma/client';

/**
 * 认证领域写操作封装
 *
 * 覆盖 IamRefreshToken 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 */
@Injectable()
export class AuthCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  createRefreshToken(args: Prisma.IamRefreshTokenCreateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamRefreshToken> {
    return this.client(tx).iamRefreshToken.create(args);
  }

  /**
   * 撤销单条 Refresh Token（isRevoked=true，保留审计轨迹）
   * 替代物理删除，满足铁律 #9：禁止物理删除以保留审计轨迹。
   */
  revokeRefreshToken(args: Prisma.IamRefreshTokenUpdateArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<IamRefreshToken> {
    return this.client(tx).iamRefreshToken.update(args);
  }

  revokeRefreshTokens(args: Prisma.IamRefreshTokenUpdateManyArgs, tx?: Prisma.TransactionClient): Prisma.PrismaPromise<Prisma.BatchPayload> {
    return this.client(tx).iamRefreshToken.updateMany(args);
  }
}
