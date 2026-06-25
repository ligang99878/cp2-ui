import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type {
  FlowHistory,
  FlowInstance,
  FlowTask,
  Prisma,
} from '@prisma/client';

/**
 * 工作流状态机引擎写操作 CRUD 辅助类。
 *
 * 封装 FlowInstance / FlowTask / FlowHistory 的 Prisma 写操作，
 * 使 no-direct-prisma-write 规则识别本类为合法的写入承载点。
 */
@Injectable()
export class EngineCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ────────────────────────────── FlowInstance ──────────────────────────────

  createFlowInstance(
    args: Prisma.FlowInstanceCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowInstance> {
    return this.client(tx).flowInstance.create(args);
  }

  updateFlowInstance(
    args: Prisma.FlowInstanceUpdateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowInstance> {
    return this.client(tx).flowInstance.update(args);
  }

  // ────────────────────────────── FlowTask ──────────────────────────────────

  createFlowTask(
    args: Prisma.FlowTaskCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowTask> {
    return this.client(tx).flowTask.create(args);
  }

  updateFlowTask(
    args: Prisma.FlowTaskUpdateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowTask> {
    return this.client(tx).flowTask.update(args);
  }

  updateManyFlowTasks(
    args: Prisma.FlowTaskUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    return this.client(tx).flowTask.updateMany(args);
  }

  // ────────────────────────────── FlowHistory ───────────────────────────────

  createFlowHistory(
    args: Prisma.FlowHistoryCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Prisma.PrismaPromise<FlowHistory> {
    return this.client(tx).flowHistory.create(args);
  }
}
