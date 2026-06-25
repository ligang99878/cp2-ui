import type { TenantContextService } from './tenant-context.service';
import { getTenantIsolatedModels, getTenantIdField } from './tenant-models.config';

/** 租户隔离 model 集合（懒加载） */
let ISOLATED_MODEL_SET: Set<string> | null = null;

function getIsolatedModelSet(): Set<string> {
  if (!ISOLATED_MODEL_SET) {
    ISOLATED_MODEL_SET = new Set(getTenantIsolatedModels());
  }
  return ISOLATED_MODEL_SET;
}

/**
 * 需要自动注入 tenant_id 过滤的 Prisma 操作（读操作）
 */
const READ_ACTIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

/**
 * 需要自动注入 tenant_id 过滤的 Prisma 操作（写操作 — WHERE 条件）
 */
const WRITE_ACTIONS_WITH_WHERE = new Set([
  'update',
  'updateMany',
  'delete',
  'deleteMany',
  'upsert',
]);

/**
 * 需要自动注入 tenant_id 到 data 的 Prisma 操作（创建操作）
 */
const CREATE_ACTIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
]);

/** Prisma 操作参数结构（租户注入所需的最小类型约束） */
interface OperationArgs {
  where?: Record<string, unknown>;
  data?: Record<string, unknown> | Record<string, unknown>[];
  create?: Record<string, unknown>;
  [key: string]: unknown;
}

/** $allOperations 回调参数类型 */
interface QueryInterceptorInput {
  args: OperationArgs;
  query: (args: OperationArgs) => Promise<unknown>;
  operation: string;
}

/**
 * 为指定 model 创建带租户隔离的 query extension 方法集。
 *
 * 使用 Prisma Client Extensions ($extends) 的 query 层来拦截操作，
 * 自动注入 tenant_id 条件。
 */
function buildModelQueryExtension(
  modelName: string,
  tenantContextService: TenantContextService,
) {
  const tenantField = getTenantIdField(modelName);

  // 通用的 query 拦截器
  async function interceptQuery({ args, query, operation }: QueryInterceptorInput) {
    // 跳过：bypass 模式（显式 runWithoutTenant）
    if (tenantContextService.shouldBypass()) {
      return query(args);
    }

    const tenantId = tenantContextService.getCurrentTenantId();
    if (!tenantId) {
      // fail-closed：无 ALS 上下文时拒绝访问租户隔离表
      if (!tenantContextService.isInRequestContext()) {
        throw new Error(
          `Tenant isolation violation: accessing "${modelName}" outside ALS context. ` +
          'Use runWithoutTenant() for cross-tenant / system-level operations.',
        );
      }
      // 在请求上下文中但 tenantId 为 null（平台级操作），放行
      return query(args);
    }

    // ── 注入 WHERE 条件（读操作 + 写操作） ──
    if (READ_ACTIONS.has(operation) || WRITE_ACTIONS_WITH_WHERE.has(operation)) {
      if (operation === 'upsert') {
        // upsert: where + create
        if (!args.where) args.where = {};
        args.where[tenantField] = tenantId;
        if (args.create && args.create[tenantField] === undefined) {
          args.create[tenantField] = tenantId;
        }
      } else {
        if (!args.where) args.where = {};
        // 对于 findUnique/findUniqueOrThrow，直接在 where 中加入 tenantField
        // Prisma 6 支持在 unique where 中添加非唯一字段
        args.where[tenantField] = tenantId;
      }
    }

    // ── 注入 DATA（创建操作） ──
    if (CREATE_ACTIONS.has(operation)) {
      if (operation === 'create') {
        if (!args.data) args.data = {};
        const data = args.data as Record<string, unknown>;
        if (data[tenantField] === undefined) {
          data[tenantField] = tenantId;
        }
      } else if (operation === 'createMany' || operation === 'createManyAndReturn') {
        if (args.data) {
          if (Array.isArray(args.data)) {
            args.data = args.data.map(
              (item: Record<string, unknown>) =>
                item[tenantField] === undefined
                  ? { ...item, [tenantField]: tenantId }
                  : item,
            );
          } else {
            if (args.data[tenantField] === undefined) {
              args.data[tenantField] = tenantId;
            }
          }
        }
      }
    }

    return query(args);
  }

  return {
    // 使用 $allOperations 拦截该 model 的所有操作
    $allOperations: interceptQuery,
  };
}

/**
 * 创建 Prisma Client Extension 配置对象，用于自动租户隔离。
 *
 * 使用方式：
 * ```ts
 * const extension = buildTenantExtension(tenantContextService);
 * const prismaWithTenant = prisma.$extends(extension);
 * ```
 *
 * 自动为所有配置的 model 注入 tenant_id 条件：
 * - 读操作（find/count/aggregate/groupBy）：注入 WHERE tenant_id = ?
 * - 写操作（update/delete）：注入 WHERE tenant_id = ?
 * - 创建操作（create/createMany）：注入 DATA tenant_id = ?
 *
 * 跳过条件：
 * 1. TenantContextService.shouldBypass() 返回 true
 * 2. 当前 model 不在 TENANT_ISOLATED_MODELS 列表中
 * 3. 当前不在 AsyncLocalStorage 上下文中（如应用启动阶段）
 */
export function buildTenantExtension(tenantContextService: TenantContextService) {
  // 动态构建所有需要隔离的 model 的 query 配置
  const modelQueries: Record<string, { $allOperations: (params: QueryInterceptorInput) => Promise<unknown> }> = {};

  for (const modelName of getIsolatedModelSet()) {
    modelQueries[modelName] = buildModelQueryExtension(modelName, tenantContextService);
  }

  return {
    name: 'tenant-isolation',
    query: modelQueries,
  };
}
