import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { buildPrismaQuery } from '../helpers/build-prisma-query';
import type { EntityMeta } from '@pane/shared';
import type { PaginatedResponse } from '../types/paginated-response';

/** Prisma model delegate 最小接口（BaseCrudService 所需的操作子集）
 *
 * 参数类型放宽为 `unknown`，以便 Prisma 各模型的 Delegate（如
 * `prisma.user`、`prisma.product` 等）通过方法参数双变性（method bivariance）
 * 自动适配；返回值仍保持 `unknown`，由调用方按需收窄。
 */
interface CrudModelDelegate {
  findMany(args?: unknown): Promise<unknown[]>;
  findUnique(args: unknown): Promise<unknown>;
  count(args?: unknown): Promise<number>;
  delete(args: unknown): Promise<unknown>;
  deleteMany(args?: unknown): Promise<{ count: number }>;
}

/**
 * Abstract base service providing generic `findAll`, `findOne`, and `remove`
 * driven by entity metadata.
 *
 * Subclasses must implement the four abstract members and can override or
 * extend any method. `create()` and `update()` are intentionally left to
 * subclasses because they typically contain entity-specific logic.
 */
export abstract class BaseCrudService<T = unknown> {
  constructor(protected prisma: PrismaService) {}

  /** Return the entity metadata definition. */
  abstract getMeta(): EntityMeta;

  /** Return the Prisma model delegate (e.g. `this.prisma.user`). */
  abstract getModel(): CrudModelDelegate;

  /** Return the Prisma `include` clause for relations. */
  abstract getInclude(): object;

  /** Transform a raw Prisma result into the public shape. */
  abstract transformItem(item: unknown): T;

  /**
   * 查询参数容器：兼容 DTO 类实例（如 `PaginationDto`）与普通对象字面量。
   * 取值时统一通过 `Record<string, unknown>` 视图访问。
   */
  async findAll(
    query: object,
    additionalWhere?: Record<string, unknown>,
  ): Promise<PaginatedResponse<T>> {
    const queryRecord = query as Record<string, unknown>;
    const meta = this.getMeta();
    const { where, skip, take, orderBy } = buildPrismaQuery(meta, queryRecord, additionalWhere);

    const [items, total] = await Promise.all([
      this.getModel().findMany({
        where,
        skip,
        take,
        orderBy,
        include: this.getInclude(),
      }),
      this.getModel().count({ where }),
    ]);

    const page = Number(queryRecord.page) || 1;
    const pageSize = Number(queryRecord.pageSize) || meta.defaultPageSize || 10;

    return {
      data: items.map((item: unknown) => this.transformItem(item)),
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string, tenantId?: string): Promise<T> {
    const where: Record<string, unknown> = { id };
    if (tenantId) where.tenantId = tenantId;

    const item = await this.getModel().findUnique({
      where,
      include: this.getInclude(),
    });

    if (!item) {
      throw new NotFoundException(`${this.getMeta().label} not found`);
    }

    return this.transformItem(item);
  }

  async remove(id: string, tenantId?: string) {
    await this.findOne(id, tenantId);
    await this.getModel().delete({
      where: { id },
    });
    return { deleted: true };
  }

  async removeBatch(ids: string[], tenantId?: string) {
    if (!ids.length) return { deleted: 0 };
    const where: Record<string, unknown> = { id: { in: ids } };
    if (tenantId) where.tenantId = tenantId;
    const result = await this.getModel().deleteMany({ where });
    return { deleted: result.count };
  }
}
