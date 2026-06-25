import type { PrismaClient } from '@prisma/client';
/**
 * 接受 PrismaClient 或其子类型（如 PrismaService）。
 * 只要求 $queryRaw 方法即可。
 *
 * 原位置：apps/server/src/common/generate-code.ts
 * 迁入 @pane/iam-core 以解除对 apps/server 内部相对路径的依赖。
 */
export type CodeSequencePrismaClient = Pick<PrismaClient, '$queryRaw'>;
/**
 * 基于 PostgreSQL 原子递增生成业务编号。
 * 格式：{prefix}{zero-padded sequence}，如 ITM000042
 */
export declare function generateCode(prisma: CodeSequencePrismaClient, key: string, prefix: string, padLength: number | undefined, tableName: string, codeColumn?: string): Promise<string>;
//# sourceMappingURL=generate-code.d.ts.map