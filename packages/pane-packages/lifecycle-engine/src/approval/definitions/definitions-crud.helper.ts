import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { FlowDefinition, Prisma } from '@prisma/client';

/**
 * 流程定义写操作 CRUD 辅助类。
 *
 * 封装 FlowDefinition 的 Prisma 写操作，
 * 使 no-direct-prisma-write 规则识别本类为合法的写入承载点。
 */
@Injectable()
export class DefinitionsCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ────────────────────────────── FlowDefinition ────────────────────────────

  createFlowDefinition(
    args: Prisma.FlowDefinitionCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowDefinition> {
    return this.client(tx).flowDefinition.create(args);
  }

  updateFlowDefinition(
    args: Prisma.FlowDefinitionUpdateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowDefinition> {
    return this.client(tx).flowDefinition.update(args);
  }

  updateManyFlowDefinitions(
    args: Prisma.FlowDefinitionUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    return this.client(tx).flowDefinition.updateMany(args);
  }
}
