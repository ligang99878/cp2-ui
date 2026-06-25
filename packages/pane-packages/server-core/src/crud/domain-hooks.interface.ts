/**
 * Domain Hooks Interface — 域服务的扩展点。
 *
 * 每个域可以注册 Hooks 来在标准 CRUD 操作的前/后插入领域逻辑。
 * Hooks 是可选的 — 不实现任何 Hook 的域等价于纯 CRUD。
 *
 * 设计原则：
 * - Hook 签名中不出现 tenantId（由框架层处理，域逻辑不感知）
 * - Hook 抛出异常 = 中止操作（pre-hooks 有阻断能力）
 * - Hook 运行在与主操作相同的事务上下文中：写侧 Hook 必传 tx 参数，
 *   Hook 内的所有写操作都必须使用 tx，不得使用 PrismaService 实例，
 *   以保证级联操作的原子性（A 失败时 B 自动回滚）。
 */

import type { PrismaClient } from '@prisma/client';

/**
 * Prisma 事务客户端类型。
 *
 * 语义上等价于 `prisma.$transaction(async (tx) => ...)` 中 tx 参数的运行时类型——
 * 即去除了顶层连接管理方法（$connect/$disconnect/$on/$transaction/$extends）的
 * PrismaClient。
 *
 * 与 apps/server 等下游消费者使用的 Prisma.TransactionClient 完全兼容，下游可以
 * 直接将事务回调中获得的 tx 传给接受 PrismaTransactionClient 参数的 API。
 */
export type PrismaTransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends' | '$use'
>;

/**
 * 域 Hook 接口（泛型 T = Prisma 模型类型）
 *
 * 所有方法均为 optional — 仅实现需要的 Hook。
 *
 * **写侧 Hook（before/after Create/Update/Delete/Publish/Archive）的 tx 参数为必传**，
 * 框架（DomainCrudService）保证调用时一定在事务上下文内并传入对应 tx 客户端。
 */
export interface DomainHooks<T = unknown> {
  /**
   * 创建前校验/丰富。
   * 可修改 data（如自动填充计算字段），抛异常中止创建。
   */
  beforeCreate?(data: Record<string, unknown>, tx: PrismaTransactionClient): Promise<void>;

  /** 创建后处理（级联操作） */
  afterCreate?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 更新前校验 */
  beforeUpdate?(
    id: string,
    data: Record<string, unknown>,
    tx: PrismaTransactionClient,
  ): Promise<void>;

  /** 更新后处理 */
  afterUpdate?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 删除前校验（引用完整性等） */
  beforeDelete?(id: string, tx: PrismaTransactionClient): Promise<void>;

  /** 删除后处理 */
  afterDelete?(id: string, tx: PrismaTransactionClient): Promise<void>;

  /** 发布前校验（仅 lifecycle=true 的域） */
  beforePublish?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 发布后处理 */
  afterPublish?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 归档前校验 */
  beforeArchive?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 归档后处理 */
  afterArchive?(entity: T, tx: PrismaTransactionClient): Promise<void>;

  /** 自定义 include/select 扩展（列表查询时） */
  getDefaultInclude?(): Record<string, unknown>;

  /** 列表查询结果后处理（如解析引用名称） */
  afterList?(entities: T[]): Promise<T[]>;
}

/**
 * Hook 注册 Token（NestJS DI）
 * 域 Hook 实现通过此 Token 注入到 DomainCrudService。
 */
export const DOMAIN_HOOKS = Symbol('DOMAIN_HOOKS');
