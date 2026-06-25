import { Injectable, Logger, type OnModuleInit, type OnModuleDestroy, Optional, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { type Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { TenantContextService } from '../tenant/tenant-context.service';
import { getTenantIsolatedModels, getTenantIdField } from '../tenant/tenant-models.config';

/** Prisma model delegate 的最小操作接口（用于动态模型名访问） */
export interface PrismaDelegate {
  findUnique(args: { where: Record<string, unknown>; select?: Record<string, boolean> }): Promise<Record<string, unknown> | null>;
  findMany(args: { where?: Record<string, unknown>; select?: Record<string, boolean> }): Promise<Record<string, unknown>[]>;
}

/** 租户隔离 model 集合（懒加载，避免模块初始化时配置未设置） */
let ISOLATED_MODEL_SET: Set<string> | null = null;

function getIsolatedModelSet(): Set<string> {
  if (!ISOLATED_MODEL_SET) {
    ISOLATED_MODEL_SET = new Set(getTenantIsolatedModels());
  }
  return ISOLATED_MODEL_SET;
}

/** 读操作集合 */
const READ_OPERATIONS = new Set([
  'findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow',
  'findMany', 'count', 'aggregate', 'groupBy',
]);

/** 写操作（带 WHERE）集合 */
const WRITE_WITH_WHERE_OPERATIONS = new Set([
  'update', 'updateMany', 'delete', 'deleteMany', 'upsert',
]);

/** 创建操作集合 */
const CREATE_OPERATIONS = new Set(['create', 'createMany', 'createManyAndReturn']);

/**
 * 递归转换 Prisma Decimal 为 JavaScript number
 * 避免 JSON 序列化时 Decimal 变成字符串导致前端计算错误
 */
export function convertDecimalToNumber(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  // Date 对象直接透传，避免被通用对象分支转换为空 {}
  if (obj instanceof Date) return obj;
  // Duck-type 检测 Prisma Decimal 实例
  if (
    typeof obj === 'object' &&
    'toNumber' in obj &&
    typeof (obj as Record<string, unknown>).toNumber === 'function' &&
    's' in obj && 'e' in obj && 'd' in obj // Prisma Decimal 特有字段
  ) {
    return (obj as { toNumber(): number }).toNumber();
  }
  if (Array.isArray(obj)) return obj.map(convertDecimalToNumber);
  if (typeof obj === 'object') {
    const converted: Record<string, unknown> = {};
    for (const key of Object.keys(obj as object)) {
      converted[key] = convertDecimalToNumber((obj as Record<string, unknown>)[key]);
    }
    return converted;
  }
  return obj;
}

/**
 * 全局响应拦截器：将 Prisma Decimal 自动转换为 JavaScript number
 * 替代 Prisma 6.x 已移除的 $use 中间件
 */
@Injectable()
export class DecimalInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => convertDecimalToNumber(data)));
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(
    @Optional() private readonly tenantContextService?: TenantContextService,
  ) {
    super({
      // 通过环境变量控制 SQL 日志输出
      // 设置 DEBUG_SQL=1 或 DEBUG_SQL=true 启用
      log: process.env.DEBUG_SQL
        ? ['error', 'warn', 'query']
        : ['error', 'warn'],
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
    });

    // 如果有 TenantContextService，返回带 tenant 隔离的代理
    if (tenantContextService) {
      return this.createTenantProxy();
    }
  }

  /**
   * 创建带租户隔离的 Proxy。
   * 拦截对 model delegate 的访问，为每个操作注入 tenant_id。
   */
  private createTenantProxy(): this {
    const injectTenantId = this.injectTenantId.bind(this);
    const tenantCtx = this.tenantContextService!;

    return new Proxy(this, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);

        // 只拦截需要租户隔离的 model
        if (typeof prop !== 'string' || !getIsolatedModelSet().has(prop)) {
          return value;
        }

        // 如果不是对象（model delegate），直接返回
        if (!value || typeof value !== 'object') {
          return value;
        }

        // 为 model delegate 创建代理
        return new Proxy(value, {
          get(modelTarget: object, operation: string | symbol) {
            const originalMethod = Reflect.get(modelTarget, operation);

            if (typeof operation !== 'string' || typeof originalMethod !== 'function') {
              return originalMethod;
            }

            // 只拦截需要处理的操作
            if (
              !READ_OPERATIONS.has(operation) &&
              !WRITE_WITH_WHERE_OPERATIONS.has(operation) &&
              !CREATE_OPERATIONS.has(operation)
            ) {
              return originalMethod.bind(modelTarget);
            }

            // 返回包装后的方法
            return (args?: Record<string, unknown>) => {
              // 跳过条件检查
              if (tenantCtx.shouldBypass()) {
                return originalMethod.call(modelTarget, args);
              }

              const tenantId = tenantCtx.getCurrentTenantId();
              if (!tenantId) {
                // fail-closed：无 ALS 上下文时拒绝访问租户隔离表
                if (!tenantCtx.isInRequestContext()) {
                  throw new Error(
                    `Tenant isolation violation: accessing "${prop as string}" outside ALS context. ` +
                    'Use runWithoutTenant() for cross-tenant / system-level operations.',
                  );
                }
                // 在请求上下文中但 tenantId 为 null（平台级操作），放行
                return originalMethod.call(modelTarget, args);
              }

              const tenantField = getTenantIdField(prop as string);
              const modifiedArgs = injectTenantId(
                args || {},
                operation,
                tenantField,
                tenantId,
              );

              return originalMethod.call(modelTarget, modifiedArgs);
            };
          },
        });
      },
    }) as this;
  }

  /**
   * 根据操作类型注入 tenant_id 到参数中
   */
  private injectTenantId(
    args: Record<string, unknown>,
    operation: string,
    tenantField: string,
    tenantId: string,
  ): Record<string, unknown> {
    const modifiedArgs = { ...args };

    // ── 读操作 + 写操作（WHERE 注入） ──
    if (READ_OPERATIONS.has(operation) || WRITE_WITH_WHERE_OPERATIONS.has(operation)) {
      // 检查 where 条件是否已经包含租户字段（避免重复注入导致冲突）
      const currentWhere = (modifiedArgs.where ?? null) as Record<string, unknown> | null;
      const whereAlreadyHasTenant = this.whereContainsTenantField(
        currentWhere,
        tenantField,
      );

      if (!whereAlreadyHasTenant) {
        if (operation === 'upsert') {
          modifiedArgs.where = { ...(currentWhere || {}), [tenantField]: tenantId };
          const create = modifiedArgs.create as Record<string, unknown> | undefined;
          if (create) {
            const newCreate = { ...create };
            if (newCreate[tenantField] === undefined) {
              newCreate[tenantField] = tenantId;
            }
            modifiedArgs.create = newCreate;
          }
        } else {
          modifiedArgs.where = { ...(currentWhere || {}), [tenantField]: tenantId };
        }
      } else if (operation === 'upsert') {
        // where 中已有租户字段，但仍需确保 create 中有租户字段
        const create = modifiedArgs.create as Record<string, unknown> | undefined;
        if (create) {
          const newCreate = { ...create };
          if (newCreate[tenantField] === undefined) {
            newCreate[tenantField] = tenantId;
          }
          modifiedArgs.create = newCreate;
        }
      }
    }

    // ── 创建操作（DATA 注入） ──
    if (CREATE_OPERATIONS.has(operation)) {
      if (operation === 'create') {
        const data = { ...((modifiedArgs.data as Record<string, unknown>) || {}) };
        if (data[tenantField] === undefined) {
          data[tenantField] = tenantId;
        }
        modifiedArgs.data = data;
      } else if (operation === 'createMany' || operation === 'createManyAndReturn') {
        if (modifiedArgs.data) {
          if (Array.isArray(modifiedArgs.data)) {
            modifiedArgs.data = (modifiedArgs.data as Record<string, unknown>[]).map(
              (item: Record<string, unknown>) =>
                item[tenantField] === undefined
                  ? { ...item, [tenantField]: tenantId }
                  : item,
            );
          } else {
            const data = { ...(modifiedArgs.data as Record<string, unknown>) };
            if (data[tenantField] === undefined) {
              data[tenantField] = tenantId;
            }
            modifiedArgs.data = data;
          }
        }
      }
    }

    return modifiedArgs;
  }

  /**
   * 检查 where 条件是否已经包含租户字段（包括嵌套在复合唯一索引中的情况）
   */
  private whereContainsTenantField(
    where: Record<string, unknown> | undefined | null,
    tenantField: string,
  ): boolean {
    if (!where || typeof where !== 'object') {
      return false;
    }

    // 检查直接包含租户字段：{ tenant_id: 'xxx' }
    if (tenantField in where) {
      return true;
    }

    // 检查复合唯一索引：{ tenant_id_setting_key: { tenant_id: 'xxx', setting_key: 'yyy' } }
    for (const key of Object.keys(where)) {
      const value = where[key];
      if (value && typeof value === 'object' && tenantField in (value as object)) {
        return true;
      }
    }

    return false;
  }

  async onModuleInit() {
    const maxRetries = 10;
    const baseDelay = 5000;
    // PrismaClient 基类的 $connect / $disconnect 在 Prisma 6.x 子类继承场景下
    // 因泛型实例化方式（generic instantiation，泛型参数实例化）差异，
    // 在部分构建环境（如 CI 上 prisma generate 顺序差异）会丢失这两个方法的静态类型，
    // 故沿用本文件 $on 的处理范式，使用 unknown 结构化断言（禁止 as any / @ts-ignore，
    // 违反 CONSTITUTION.md F1 红线）锁定运行时已存在的方法签名。
    const prismaCore = this as unknown as {
      $connect(): Promise<void>;
      $disconnect(): Promise<void>;
    };
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await prismaCore.$connect();
        this.logger.log('Database connected successfully');
        if (this.tenantContextService) {
          this.logger.log('Prisma tenant isolation proxy active');
        }

        // 如果启用了 DEBUG_SQL，监听 query 事件输出详细 SQL
        if (process.env.DEBUG_SQL) {
          // PrismaClient.$on('query', ...) 需 'query' 发射器在 schema log 中启用，
          // 运行时类型与静态重载不完全匹配，采用结构型 unknown 断言
          (
            this as unknown as {
              $on(
                event: 'query',
                listener: (e: { query: string; params: string; duration: number }) => void,
              ): void;
            }
          ).$on('query', (e) => {
            this.logger.debug(
              `\n[SQL] ${e.query}\n[Params] ${e.params}\n[Duration] ${e.duration}ms\n`,
            );
          });
        }

        return;
      } catch (error) {
        if (attempt === maxRetries) throw error;
        const delay = baseDelay * attempt;
        this.logger.warn(
          `Database connection failed (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms...`,
        );
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  async onModuleDestroy() {
    // 同 onModuleInit 注释：以 unknown 结构化断言桥接 PrismaClient 基类方法，
    // 在 Prisma 6.x 不同构建环境中保持类型稳定。
    await (this as unknown as { $disconnect(): Promise<void> }).$disconnect();
  }

  /**
   * 通过模型名动态获取 Prisma model delegate。
   * 集中管理动态访问的类型断言，避免业务代码中出现 as any。
   */
  getDelegate(modelName: string): PrismaDelegate | undefined {
    const delegate = (this as unknown as Record<string, unknown>)[modelName];
    if (delegate && typeof delegate === 'object' && 'findUnique' in delegate) {
      return delegate as PrismaDelegate;
    }
    return undefined;
  }
}
