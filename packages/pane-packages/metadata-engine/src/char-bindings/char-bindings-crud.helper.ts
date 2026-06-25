import { Injectable } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type {
  Prisma,
  CharacteristicAssignment,
  CharacteristicValue,
} from '@prisma/client';

/**
 * 特征绑定 / 特征值 领域写操作封装
 *
 * 覆盖 CharacteristicAssignment 和 CharacteristicValue 两个模型的所有写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 *
 * 显式返回类型避免 .d.ts 中泄露 Prisma runtime 路径（TS2742 declaration emit）。
 */
@Injectable()
export class CharBindingsCrud {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  // ── CharacteristicAssignment ─────────────────

  createAssignment(
    args: Prisma.CharacteristicAssignmentCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<CharacteristicAssignment> {
    return this.client(tx).characteristicAssignment.create(args) as Promise<CharacteristicAssignment>;
  }

  updateAssignment(
    args: Prisma.CharacteristicAssignmentUpdateArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<CharacteristicAssignment> {
    return this.client(tx).characteristicAssignment.update(args) as Promise<CharacteristicAssignment>;
  }

  updateAssignmentsMany(
    args: Prisma.CharacteristicAssignmentUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<{ count: number }> {
    return this.client(tx).characteristicAssignment.updateMany(args);
  }

  // ── CharacteristicValue ───────────────────

  createValue(
    args: Prisma.CharacteristicValueCreateArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<CharacteristicValue> {
    return this.client(tx).characteristicValue.create(args) as Promise<CharacteristicValue>;
  }

  updateValue(
    args: Prisma.CharacteristicValueUpdateArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<CharacteristicValue> {
    return this.client(tx).characteristicValue.update(args) as Promise<CharacteristicValue>;
  }

  updateValuesMany(
    args: Prisma.CharacteristicValueUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ): Promise<{ count: number }> {
    return this.client(tx).characteristicValue.updateMany(args);
  }
}
