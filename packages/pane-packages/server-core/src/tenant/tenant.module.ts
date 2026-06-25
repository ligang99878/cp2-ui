import { type DynamicModule, Global, Module, type NestModule, type MiddlewareConsumer } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TenantContextService } from './tenant-context.service';
import { TenantFilterInterceptor } from './tenant-filter.interceptor';
import { TenantMiddleware } from './tenant.middleware';

/** 租户隔离配置接口 */
export interface TenantIsolationConfig {
  /** 需要自动租户隔离的 Prisma Model 列表（camelCase 格式） */
  isolatedModels: string[];
  /** 各 model 的 tenantId 字段名映射，默认为 'tenant_id' */
  tenantIdFieldMap?: Record<string, string>;
}

/**
 * TenantModule — 提供自动租户隔离能力。
 *
 * 使用方式：
 * ```typescript
 * // 在 AppModule 中导入并配置
 * TenantModule.forRoot({
 *   isolatedModels: ['salesOrder', 'salesOrderItem', 'orderSetting'],
 *   tenantIdFieldMap: {
 *     sample: 'tenantId', // 自定义字段名
 *   },
 * })
 * ```
 *
 * 特性：
 * - 每个应用可以自定义需要隔离的 model 列表
 * - 支持自定义 tenantId 字段名
 * - 需要跳过过滤的方法使用 @BypassTenantFilter() 装饰器
 * - 需要在代码块中跳过过滤使用 tenantContextService.runWithoutTenant()
 */
@Global()
@Module({})
export class TenantModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // 为所有路由创建 ALS 租户上下文入口；TenantGuard 会随后写入具体 tenantId
    consumer.apply(TenantMiddleware).forRoutes('*');
  }

  static forRoot(config: TenantIsolationConfig): DynamicModule {
    // 将配置存储到全局，供 PrismaService 和 middleware 使用
    globalThis.__TENANT_ISOLATION_CONFIG__ = config;

    return {
      module: TenantModule,
      providers: [
        TenantContextService,
        TenantMiddleware,
        {
          provide: APP_INTERCEPTOR,
          useClass: TenantFilterInterceptor,
        },
      ],
      exports: [TenantContextService],
    };
  }
}

/** 全局配置存储（模块间共享） */
declare global {
  var __TENANT_ISOLATION_CONFIG__: TenantIsolationConfig | undefined;
}
