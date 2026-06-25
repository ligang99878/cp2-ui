import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

/**
 * 租户上下文存储结构
 */
export interface TenantStore {
  /** 当前请求的租户ID */
  tenantId: string | null;
  /** 是否跳过租户过滤（用于跨租户操作场景） */
  bypassTenantFilter: boolean;
}

/**
 * TenantContextService — 基于 AsyncLocalStorage 的请求级租户上下文管理。
 *
 * 核心职责：
 * 1. 在请求生命周期内存储和传递 tenantId
 * 2. 供 Prisma Middleware 读取当前租户，自动注入 WHERE 条件
 * 3. 提供 bypass 机制，允许特定操作跳过租户过滤
 *
 * 使用方式：
 * - 正常请求：TenantMiddleware 自动设置 tenantId
 * - 跳过过滤：调用 runWithoutTenant() 包裹代码块
 */
@Injectable()
export class TenantContextService {
  private static readonly storage = new AsyncLocalStorage<TenantStore>();

  /**
   * 获取 AsyncLocalStorage 实例（供 NestJS Middleware 使用）
   */
  getStorage(): AsyncLocalStorage<TenantStore> {
    return TenantContextService.storage;
  }

  /**
   * 在指定租户上下文中执行回调
   */
  run<T>(tenantId: string | null, callback: () => T): T {
    return TenantContextService.storage.run(
      { tenantId, bypassTenantFilter: false },
      callback,
    );
  }

  /**
   * 在无租户过滤的上下文中执行回调。
   * 适用于：跨租户查询、系统级任务、定时任务等。
   *
   * @example
   * ```ts
   * const allOrders = await this.tenantContext.runWithoutTenant(async () => {
   *   return this.prisma.salesOrder.findMany();
   * });
   * ```
   */
  runWithoutTenant<T>(callback: () => T): T {
    const currentStore = TenantContextService.storage.getStore();
    return TenantContextService.storage.run(
      {
        tenantId: currentStore?.tenantId ?? null,
        bypassTenantFilter: true,
      },
      callback,
    );
  }

  /**
   * 获取当前请求的租户ID（如果在 ALS 上下文中）
   */
  getCurrentTenantId(): string | null {
    const store = TenantContextService.storage.getStore();
    return store?.tenantId ?? null;
  }

  /**
   * 当前是否应跳过租户过滤
   *
   * Fail-closed 策略：无 ALS 上下文时返回 false（不跳过），
   * 强制所有非请求链路代码必须显式 runWithoutTenant() 声明 bypass。
   */
  shouldBypass(): boolean {
    const store = TenantContextService.storage.getStore();
    if (!store) return false; // fail-closed：无上下文 = 不跳过
    return store.bypassTenantFilter;
  }

  /**
   * 当前是否在 ALS 请求上下文中
   *
   * 用于消费者区分「平台级操作（有上下文但 tenantId 为 null）」与
   * 「非法无上下文访问（应拒绝）」。
   */
  isInRequestContext(): boolean {
    return TenantContextService.storage.getStore() !== undefined;
  }
}
