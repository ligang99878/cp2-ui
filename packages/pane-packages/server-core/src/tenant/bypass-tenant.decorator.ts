import { SetMetadata } from '@nestjs/common';

/**
 * 标记 Controller 方法跳过自动租户过滤的装饰器 key。
 */
export const BYPASS_TENANT_FILTER_KEY = 'bypassTenantFilter';

/**
 * 标记 Controller 方法跳过 Prisma 自动租户过滤。
 *
 * 使用场景：
 * - 平台管理员的跨租户查询接口
 * - 系统内部的聚合统计接口
 * - 需要查询所有租户数据的报表接口
 *
 * 注意：此装饰器仅跳过 Prisma Middleware 的自动过滤，
 * TenantGuard 的路由级校验仍然生效（除非同时使用 @SkipTenantGuard()）。
 *
 * @example
 * ```ts
 * @Get('all-tenants/stats')
 * @BypassTenantFilter()
 * @SkipTenantGuard()
 * async getCrossTenantsStats() {
 *   // 此方法中的 Prisma 查询不会自动注入 tenant_id
 *   return this.service.getGlobalStats();
 * }
 * ```
 */
export const BypassTenantFilter = () => SetMetadata(BYPASS_TENANT_FILTER_KEY, true);
