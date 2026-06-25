/**
 * DomainCrudService — 通用域 CRUD 服务。
 *
 * 根据 DomainConfig 自动提供标准 CRUD 操作，强制保障：
 * - tenantId 注入（优先从 TenantContextService 获取当前认证租户，兜底 PLATFORM_TENANT_ID）
 * - 软删除过滤（自动附加 deletedAt: null）
 * - 分页安全（分页模式 LIMIT ∈ [1, 200]；全量模式 all=true 硬上限 2000；仅计数 countOnly=true）
 * - 模糊搜索（基于 searchFields 配置）
 *
 * 域 Service 通过 DI 注入此服务，不直接操作 PrismaService。
 * Hook 机制允许域逻辑在标准流程中插入前/后处理。
 */

import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ulid } from 'ulid';
// 注意：这两个 import 必须是 value import（值导入），禁止加 `type` 修饰符。
// 原因：DomainCrudService 通过构造函数注入这两个服务，TypeScript 的
// `emitDecoratorMetadata`（装饰器元数据发射）依赖运行时的类引用来生成
// `design:paramtypes`（设计期参数类型）。type-only import（仅类型导入）
// 会被编译期完全擦除，导致 NestJS 在 DI 解析时拿到 `Function` 占位符，
// 抛出 `UnknownDependenciesException ... (?, Function)`。
import { PrismaService } from '../prisma/prisma.service';
import { TenantContextService } from '../tenant/tenant-context.service';
import { PLATFORM_TENANT_ID } from '../constants/platform-tenant';
import type { DomainConfig } from './domain-config';
import { type DomainHooks, type PrismaTransactionClient } from './domain-hooks.interface';
import {
  EntityNotFoundException,
  DuplicateCodeException,
  InvalidStateTransitionException,
} from './domain-errors';
import { buildPaginationMeta, type ListResponse } from './response.types';

/**
 * Publish 状态常量（本地定义，与 Prisma schema enum PublishStatus 值一致）。
 *
 * 为什么不从 @prisma/client 导入：
 * - PublishStatus 是 Prisma generator 生成的枚举，不在 @prisma/client 的 postinstall stub 中。
 * - pnpm 严格隔离下，server-core 的类型检查可能发生在 prisma:generate 运行之前，
 *   此时 .prisma/client 尚未生成枚举，进而 CI 报「no exported member 'PublishStatus'」。
 * - 作为平台基础包，不应硬依赖宿主应用的 schema 生成产物。
 *
 * 使用常量对象 + 从中派生的字面量联合类型，与 schema 契约一致且与 Prisma 生成枚举的运行时值互通。
 */
export const PublishStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
  DEPRECATED: 'DEPRECATED',
} as const;
export type PublishStatus = (typeof PublishStatus)[keyof typeof PublishStatus];

/** Prisma model delegate 接口（用于动态模型名访问，避免显式 any） */
type PrismaModelMap = Record<string, Record<string, (...args: unknown[]) => Promise<Record<string, unknown>>>>;

/** 单个 Prisma model delegate 的标准方法签名 */
interface PrismaDelegate {
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  findFirst(args: Record<string, unknown>): Promise<unknown | null>;
  count(args: Record<string, unknown>): Promise<number>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  delete(args: Record<string, unknown>): Promise<unknown>;
  createMany(args: { data: unknown[]; skipDuplicates?: boolean }): Promise<{ count: number }>;
  deleteMany(args: { where: Record<string, unknown> }): Promise<{ count: number }>;
  upsert(args: Record<string, unknown>): Promise<unknown>;
}

/**
 * Prisma 事务客户端类型从 domain-hooks.interface 重新导出（保持 API 兼容）。
 * 只有一处定义，避免重复与不一致。
 */
export type { PrismaTransactionClient };

/** 标准查询参数 */
export interface QueryParams {
  /** 全量加载模式（忽略 page/pageSize，硬上限 2000） */
  all?: boolean;
  /** 仅计数模式（只返回 total，不查询数据） */
  countOnly?: boolean;
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  /** 发布状态筛选 */
  publishStatus?: PublishStatus;
  /** 额外 where 条件 */
  filters?: Record<string, unknown>;
}

/** CRUD 操作通用选项（租户字段配置） */
export interface CrudOptions {
  /** 租户字段名覆盖，优先于 DomainConfig.tenantField，默认 'tenantId' */
  tenantField?: string;
  /** 租户值自定义解析函数，默认从 TenantContextService 获取当前租户 ID */
  tenantValue?: () => string;
}

/** 写操作选项（create / update / delete） */
export interface WriteOptions extends CrudOptions {
  /** 跳过生命周期钩子（beforeCreate/afterCreate、beforeUpdate/afterUpdate 等） */
  skipLifecycle?: boolean;
  /** 外部事务句柄 — 传入时使用该客户端执行写操作，而非 this.prisma */
  tx?: PrismaTransactionClient;
}

/** 分页范围限制 */
const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 20;
/** 全量加载硬上限：防止误用导致性能问题 */
const ALL_MODE_HARD_LIMIT = 2000;

/** 审计事件表（MdmChangeEvent）的 Prisma model 名称 */
const CHANGE_EVENT_MODEL = 'mdmChangeEvent';

@Injectable()
export class DomainCrudService {
  private readonly logger = new Logger(DomainCrudService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantCtx: TenantContextService,
  ) {}

  /**
   * 解析当前租户 ID：优先从认证上下文获取，兜底 PLATFORM_TENANT_ID。
   * 控制器使用 @SkipTenantGuard() 时上下文为空，自动降级到平台级。
   */
  private resolveTenantId(): string {
    return this.tenantCtx.getCurrentTenantId() ?? PLATFORM_TENANT_ID;
  }

  /**
   * 解析租户过滤条件：返回 `{ [tenantField]: value }` 键值对。
   * 优先级：options.tenantField > config.tenantField > 'tenantId'
   */
  private resolveTenantFilter(
    config: DomainConfig,
    options?: CrudOptions,
  ): Record<string, string> {
    const field = options?.tenantField ?? config.tenantField ?? 'tenantId';
    const value = options?.tenantValue
      ? options.tenantValue()
      : this.resolveTenantId();
    return { [field]: value };
  }

  // ─── 查询操作 ──────────────────────────────────────────────────────────

  /**
   * 分页列表查询。
   * 自动附加：tenantId + 软删除过滤 + 搜索 + 排序 + 分页
   */
  async findAll<T>(
    config: DomainConfig,
    params: QueryParams = {},
    hooks?: DomainHooks<T>,
    include?: Record<string, unknown>,
  ): Promise<ListResponse<T>> {
    const delegate = this.getDelegate(config.model);
    const where = this.buildWhere(config, params);

    // countOnly 模式：只计数，不查询数据
    if (params.countOnly === true) {
      const total = await delegate.count({ where });
      return {
        data: [] as T[],
        meta: buildPaginationMeta(total, 1, 0),
      };
    }

    const orderBy = this.buildOrderBy(config, params);

    // all=true 模式：跳过分页，返回全量（硬上限保护）
    const isAllMode = params.all === true;
    const { skip, take } = isAllMode
      ? { skip: 0, take: ALL_MODE_HARD_LIMIT }
      : this.buildPagination(params);

    const defaultInclude = hooks?.getDefaultInclude?.() ?? {};
    const mergedInclude = { ...defaultInclude, ...include };

    const [data, total] = await Promise.all([
      delegate.findMany({
        where,
        orderBy,
        skip,
        take,
        ...(Object.keys(mergedInclude).length > 0 ? { include: mergedInclude } : {}),
      }),
      delegate.count({ where }),
    ]);

    let result = data as T[];
    if (hooks?.afterList) {
      result = await hooks.afterList(result);
    }

    return {
      data: result,
      meta: buildPaginationMeta(total, params.page ?? 1, take),
    };
  }

  /**
   * 单条查询（by ID）。
   * 自动附加：tenantId + 软删除过滤
   */
  async findById<T>(
    config: DomainConfig,
    id: string,
    include?: Record<string, unknown>,
  ): Promise<T> {
    const delegate = this.getDelegate(config.model);
    const tenantField = config.tenantField ?? 'tenantId';
    const where: Record<string, unknown> = {
      id,
      [tenantField]: this.resolveTenantId(),
    };
    if (config.softDelete) {
      where.deletedAt = null;
    }

    const entity = await delegate.findFirst({
      where,
      ...(include ? { include } : {}),
    });

    if (!entity) {
      throw new EntityNotFoundException(config.entityType, id);
    }

    return entity as T;
  }

  // ─── 写操作 ──────────────────────────────────────────────────────────

  /**
   * 创建实体。
   * 自动注入：id (ULID) + tenantId + 编码唯一性检查
   */
  async create<T>(
    config: DomainConfig,
    data: object,
    hooks?: DomainHooks<T>,
    options?: WriteOptions,
  ): Promise<T> {
    const dataRec = data as Record<string, unknown>;

    return this.runInTx(options, async (tx) => {
      const txOptions: WriteOptions = { ...options, tx };

      // 编码唯一性检查（走事务客户端）
      if (dataRec.code) {
        await this.assertCodeUnique(config, dataRec.code as string, undefined, txOptions);
      }

      // Hook: beforeCreate（skipLifecycle 时跳过）
      if (!options?.skipLifecycle && hooks?.beforeCreate) {
        await hooks.beforeCreate(dataRec, tx);
      }

      const delegate = this.getDelegate(config.model, tx);
      const tenantFilter = this.resolveTenantFilter(config, options);
      const createData: Record<string, unknown> = {
        id: ulid(),
        ...tenantFilter,
        ...dataRec,
      };

      // 生命周期实体：初始化 publishStatus + revision
      if (config.lifecycle) {
        createData.publishStatus = createData.publishStatus ?? PublishStatus.DRAFT;
      }
      if (config.revision) {
        createData.revision = 1;
      }

      const entity = await delegate.create({ data: createData });

      // Hook: afterCreate
      if (!options?.skipLifecycle && hooks?.afterCreate) {
        await hooks.afterCreate(entity as T, tx);
      }

      return entity as T;
    });
  }

  /**
   * 更新实体。
   * 自动：存在性检查 + 编码唯一性(如改code)
   */
  async update<T>(
    config: DomainConfig,
    id: string,
    data: object,
    hooks?: DomainHooks<T>,
    options?: WriteOptions,
  ): Promise<T> {
    const dataRec = data as Record<string, unknown>;

    return this.runInTx(options, async (tx) => {
      const txOptions: WriteOptions = { ...options, tx };

      // 先确认实体存在（走事务客户端，避免快照不一致）
      await this.assertExists(config, id, tx);

      // 编码唯一性（如果更新了 code）
      if (dataRec.code) {
        await this.assertCodeUnique(config, dataRec.code as string, id, txOptions);
      }

      // Hook: beforeUpdate
      if (!options?.skipLifecycle && hooks?.beforeUpdate) {
        await hooks.beforeUpdate(id, dataRec, tx);
      }

      const delegate = this.getDelegate(config.model, tx);
      const entity = await delegate.update({
        where: { id },
        data: dataRec,
      });

      // Hook: afterUpdate
      if (!options?.skipLifecycle && hooks?.afterUpdate) {
        await hooks.afterUpdate(entity as T, tx);
      }

      return entity as T;
    });
  }

  /**
   * 软删除实体。
   * 如果域配置了 softDelete，则设置 deletedAt；否则物理删除。
   */
  async delete<T>(
    config: DomainConfig,
    id: string,
    hooks?: DomainHooks<T>,
    options?: WriteOptions,
  ): Promise<void> {
    await this.runInTx(options, async (tx) => {
      // 确认存在（走事务客户端）
      await this.assertExists(config, id, tx);

      // Hook: beforeDelete
      if (!options?.skipLifecycle && hooks?.beforeDelete) {
        await hooks.beforeDelete(id, tx);
      }

      const delegate = this.getDelegate(config.model, tx);

      if (config.softDelete) {
        await delegate.update({
          where: { id },
          data: { deletedAt: new Date() },
        });
      } else {
        await delegate.delete({ where: { id } });
      }

      // Hook: afterDelete
      if (!options?.skipLifecycle && hooks?.afterDelete) {
        await hooks.afterDelete(id, tx);
      }
    });
  }

  /**
   * 批量软删除。
   */
  async batchDelete<T>(
    config: DomainConfig,
    ids: string[],
    hooks?: DomainHooks<T>,
    options?: WriteOptions,
  ): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await this.delete(config, id, hooks, options);
        success++;
      } catch {
        failed++;
      }
    }
    return { success, failed };
  }

  /**
   * 批量插入（直通 Prisma createMany，不走单条 Hook）。
   */
  async bulkCreate(
    modelName: string,
    data: Record<string, unknown>[],
    options?: WriteOptions & { skipDuplicates?: boolean },
  ): Promise<{ count: number }> {
    if (!data || data.length === 0) {
      return { count: 0 };
    }
    const tenantField = options?.tenantField ?? 'tenantId';
    const tenantValue = options?.tenantValue
      ? options.tenantValue()
      : this.resolveTenantId();
    const enriched = data.map((row) =>
      row[tenantField] !== undefined ? row : { ...row, [tenantField]: tenantValue },
    );
    const delegate = this.getDelegate(modelName, options?.tx);
    return delegate.createMany({
      data: enriched,
      skipDuplicates: options?.skipDuplicates ?? false,
    });
  }

  /**
   * 批量物理删除（直通 Prisma deleteMany，不走单条 Hook，不软删）。
   */
  async bulkDelete(
    modelName: string,
    where: Record<string, unknown>,
    options?: WriteOptions,
  ): Promise<{ count: number }> {
    const tenantField = options?.tenantField ?? 'tenantId';
    const tenantValue = options?.tenantValue
      ? options.tenantValue()
      : this.resolveTenantId();
    const enrichedWhere =
      where[tenantField] !== undefined ? where : { ...where, [tenantField]: tenantValue };
    const delegate = this.getDelegate(modelName, options?.tx);
    return delegate.deleteMany({ where: enrichedWhere });
  }

  /**
   * 有则更新、无则创建（upsert）。
   * 不走单条 Hook，保持高性能。
   */
  async upsert<T>(
    config: DomainConfig,
    where: Record<string, unknown>,
    create: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: WriteOptions,
  ): Promise<T> {
    const delegate = this.getDelegate(config.model, options?.tx);
    const tenantFilter = this.resolveTenantFilter(config, options);
    const enrichedCreate: Record<string, unknown> = {
      id: create.id ?? ulid(),
      ...tenantFilter,
      ...create,
    };
    if (config.lifecycle) {
      enrichedCreate.publishStatus = enrichedCreate.publishStatus ?? PublishStatus.DRAFT;
    }
    if (config.revision) {
      enrichedCreate.revision = 1;
    }
    const entity = await delegate.upsert({
      where,
      create: enrichedCreate,
      update,
    });
    return entity as T;
  }

  // ─── 生命周期操作 ──────────────────────────────────────────────────────

  /**
   * 发布实体（DRAFT/ARCHIVED → PUBLISHED）。
   */
  async publish<T>(
    config: DomainConfig,
    id: string,
    hooks?: DomainHooks<T>,
    operatorId?: string,
    operatorName?: string,
  ): Promise<T> {
    if (!config.lifecycle) {
      throw new InvalidStateTransitionException(config.entityType, 'N/A', 'PUBLISH');
    }

    const entity = await this.findById<Record<string, unknown>>(config, id);
    const currentStatus = entity.publishStatus as PublishStatus;

    if (currentStatus === PublishStatus.PUBLISHED) {
      throw new InvalidStateTransitionException(config.entityType, currentStatus, 'PUBLISH');
    }
    if (currentStatus === PublishStatus.ARCHIVED) {
      throw new InvalidStateTransitionException(config.entityType, currentStatus, 'PUBLISH');
    }

    const result = await this.prisma.$transaction(async (rawTx: unknown) => {
      const tx = rawTx as PrismaTransactionClient;

      if (hooks?.beforePublish) {
        await hooks.beforePublish(entity as unknown as T, tx);
      }

      const updateData: Record<string, unknown> = {
        publishStatus: PublishStatus.PUBLISHED,
      };
      if (config.revision) {
        updateData.revision = ((entity.revision as number) ?? 0) + 1;
      }

      const model = (tx as unknown as PrismaModelMap)[config.model];
      if (!model || typeof model.update !== 'function') {
        throw new BadRequestException(`Model ${config.model} not available in transaction`);
      }
      const updated = await model.update({
        where: { id },
        data: updateData,
      });

      await this.writeChangeEvent(tx, {
        entityType: config.entityType,
        entityId: id,
        action: 'PUBLISH',
        fromStatus: currentStatus,
        toStatus: PublishStatus.PUBLISHED,
        revision: (updated.revision as number) ?? 1,
        entitySnapshot: updated as object,
        operatorId,
        operatorName,
      });

      if (hooks?.afterPublish) {
        await hooks.afterPublish(updated as T, tx);
      }

      return updated;
    });

    return result as T;
  }

  /**
   * 归档实体（PUBLISHED → ARCHIVED）。
   */
  async archive<T>(
    config: DomainConfig,
    id: string,
    reason?: string,
    hooks?: DomainHooks<T>,
    operatorId?: string,
    operatorName?: string,
  ): Promise<T> {
    if (!config.lifecycle) {
      throw new InvalidStateTransitionException(config.entityType, 'N/A', 'ARCHIVE');
    }

    const entity = await this.findById<Record<string, unknown>>(config, id);
    const currentStatus = entity.publishStatus as PublishStatus;

    if (currentStatus !== PublishStatus.PUBLISHED) {
      throw new InvalidStateTransitionException(config.entityType, currentStatus, 'ARCHIVE');
    }

    const result = await this.prisma.$transaction(async (rawTx: unknown) => {
      const tx = rawTx as PrismaTransactionClient;

      if (hooks?.beforeArchive) {
        await hooks.beforeArchive(entity as unknown as T, tx);
      }

      const model = (tx as unknown as PrismaModelMap)[config.model];
      if (!model || typeof model.update !== 'function') {
        throw new BadRequestException(`Model ${config.model} not available in transaction`);
      }
      const updated = await model.update({
        where: { id },
        data: { publishStatus: PublishStatus.ARCHIVED },
      });

      await this.writeChangeEvent(tx, {
        entityType: config.entityType,
        entityId: id,
        action: 'ARCHIVE',
        fromStatus: currentStatus,
        toStatus: PublishStatus.ARCHIVED,
        revision: (updated.revision as number) ?? 1,
        entitySnapshot: updated as object,
        operatorId,
        operatorName,
        remark: reason,
      });

      if (hooks?.afterArchive) {
        await hooks.afterArchive(updated as T, tx);
      }

      return updated;
    });

    return result as T;
  }

  /**
   * 撤回到草稿（PUBLISHED/ARCHIVED → DRAFT）。
   */
  async revertToDraft<T>(
    config: DomainConfig,
    id: string,
    _hooks?: DomainHooks<T>,
    operatorId?: string,
    operatorName?: string,
  ): Promise<T> {
    if (!config.lifecycle) {
      throw new InvalidStateTransitionException(config.entityType, 'N/A', 'REVERT_TO_DRAFT');
    }

    const entity = await this.findById<Record<string, unknown>>(config, id);
    const currentStatus = entity.publishStatus as PublishStatus;

    if (currentStatus === PublishStatus.DRAFT) {
      throw new InvalidStateTransitionException(config.entityType, currentStatus, 'REVERT_TO_DRAFT');
    }

    const result = await this.prisma.$transaction(async (rawTx: unknown) => {
      const tx = rawTx as PrismaTransactionClient;
      const model = (tx as unknown as PrismaModelMap)[config.model];
      if (!model || typeof model.update !== 'function') {
        throw new BadRequestException(`Model ${config.model} not available in transaction`);
      }
      const updated = await model.update({
        where: { id },
        data: { publishStatus: PublishStatus.DRAFT },
      });

      await this.writeChangeEvent(tx, {
        entityType: config.entityType,
        entityId: id,
        action: 'REVERT_TO_DRAFT',
        fromStatus: currentStatus,
        toStatus: PublishStatus.DRAFT,
        revision: (updated.revision as number) ?? 1,
        entitySnapshot: updated as object,
        operatorId,
        operatorName,
      });

      return updated;
    });

    return result as T;
  }

  // ─── 内部辅助 ──────────────────────────────────────────────────────────

  /**
   * 写审计事件到 MdmChangeEvent 表。
   * 通过动态访问保持 server-core 不静态依赖具体 schema 模型。
   */
  private async writeChangeEvent(
    tx: PrismaTransactionClient,
    payload: {
      entityType: string;
      entityId: string;
      action: string;
      fromStatus: PublishStatus | string;
      toStatus: PublishStatus | string;
      revision: number;
      entitySnapshot: object;
      operatorId?: string;
      operatorName?: string;
      remark?: string;
    },
  ): Promise<void> {
    const model = (tx as unknown as PrismaModelMap)[CHANGE_EVENT_MODEL];
    if (!model || typeof model.create !== 'function') {
      // 宿主应用未提供 mdmChangeEvent 表时，降级为 warn 不阻断主流程
      this.logger.warn(`[DomainCrudService] ${CHANGE_EVENT_MODEL} 模型不可用，跳过审计事件写入`);
      return;
    }
    await model.create({
      data: {
        id: ulid(),
        entityType: payload.entityType,
        entityId: payload.entityId,
        action: payload.action,
        fromStatus: payload.fromStatus,
        toStatus: payload.toStatus,
        revision: payload.revision,
        entitySnapshot: payload.entitySnapshot,
        operatorId: payload.operatorId ?? null,
        operatorName: payload.operatorName ?? null,
        remark: payload.remark ?? null,
      },
    });
  }

  /**
   * 在事务上下文中执行回调。
   */
  private runInTx<R>(
    options: WriteOptions | undefined,
    fn: (tx: PrismaTransactionClient) => Promise<R>,
  ): Promise<R> {
    if (options?.tx) {
      return fn(options.tx);
    }
    return this.prisma.$transaction(async (rawTx: unknown) =>
      fn(rawTx as PrismaTransactionClient),
    );
  }

  /** 在事务客户端上确认实体存在 */
  private async assertExists(
    config: DomainConfig,
    id: string,
    tx: PrismaTransactionClient,
  ): Promise<void> {
    const delegate = this.getDelegate(config.model, tx);
    const tenantField = config.tenantField ?? 'tenantId';
    const where: Record<string, unknown> = {
      id,
      [tenantField]: this.resolveTenantId(),
    };
    if (config.softDelete) {
      where.deletedAt = null;
    }
    const entity = await delegate.findFirst({ where });
    if (!entity) {
      throw new EntityNotFoundException(config.entityType, id);
    }
  }

  /** 获取 Prisma model delegate（支持事务客户端） */
  private getDelegate(
    modelName: string,
    client?: PrismaTransactionClient,
  ): PrismaDelegate {
    const target = client ?? this.prisma;
    const delegate = (target as unknown as Record<string, PrismaDelegate>)[modelName];
    if (!delegate) {
      throw new Error(`Prisma model "${modelName}" 不存在，请检查 DomainRegistry 配置`);
    }
    return delegate;
  }

  /** 构建 WHERE 条件（支持可配置租户字段） */
  private buildWhere(config: DomainConfig, params: QueryParams): Record<string, unknown> {
    const tenantField = config.tenantField ?? 'tenantId';
    const where: Record<string, unknown> = {
      [tenantField]: this.resolveTenantId(),
    };

    if (config.softDelete) {
      where.deletedAt = null;
    }

    if (params.publishStatus && config.lifecycle) {
      where.publishStatus = params.publishStatus;
    }

    if (params.search && config.searchFields.length > 0) {
      const searchConditions = config.searchFields.map((field) => ({
        [field]: { contains: params.search, mode: 'insensitive' },
      }));
      where.OR = searchConditions;
    }

    if (params.filters) {
      Object.assign(where, params.filters);
    }

    return where;
  }

  /** 通用安全排序字段（所有域模型均具备） */
  private static readonly UNIVERSAL_SORT_FIELDS = ['createdAt', 'updatedAt', 'code', 'name'];

  /** 构建排序（R08 合规：标识符位置白名单校验） */
  private buildOrderBy(
    config: DomainConfig,
    params: QueryParams,
  ): Record<string, string> {
    const requestedField = params.sortBy ?? config.defaultSort ?? 'createdAt';
    const dir = params.sortOrder ?? config.defaultSortDir ?? 'desc';

    const allowedFields = config.sortableFields
      ?? [...config.searchFields, ...DomainCrudService.UNIVERSAL_SORT_FIELDS];

    const field = allowedFields.includes(requestedField)
      ? requestedField
      : (config.defaultSort && allowedFields.includes(config.defaultSort)
        ? config.defaultSort
        : 'createdAt');

    if (field !== requestedField) {
      this.logger.warn(
        '[ ] sortBy " " 不在允许排序字段白名单中，降级为 " "', { entityType: config.entityType, requestedField, field },
      );
    }

    return { [field]: dir };
  }

  /** 构建分页参数 */
  private buildPagination(params: QueryParams): { skip: number; take: number } {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, params.pageSize ?? DEFAULT_PAGE_SIZE));
    return { skip: (page - 1) * pageSize, take: pageSize };
  }

  /** 断言编码唯一（支持可配置租户字段和事务客户端） */
  private async assertCodeUnique(
    config: DomainConfig,
    code: string,
    excludeId?: string,
    options?: WriteOptions,
  ): Promise<void> {
    const delegate = this.getDelegate(config.model, options?.tx);
    const tenantFilter = this.resolveTenantFilter(config, options);
    const where: Record<string, unknown> = {
      ...tenantFilter,
      code,
    };
    if (config.softDelete) {
      where.deletedAt = null;
    }
    if (excludeId) {
      where.id = { not: excludeId };
    }

    const existing = await delegate.findFirst({ where });
    if (existing) {
      throw new DuplicateCodeException(config.entityType, code);
    }
  }
}
