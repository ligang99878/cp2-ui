# @pane/server-core 集成指南

> NestJS 模块化单体后端的基础设施层包，提供 Prisma 数据访问、域 CRUD 框架、JWT 认证、多租户隔离、统一异常处理和应用启动引导等标准能力。

## 目录

- [1. 概述](#1-概述)
- [2. 架构总览](#2-架构总览)
- [3. 快速接入](#3-快速接入)
  - [3.1 添加依赖](#31-添加依赖)
  - [3.2 配置 PrismaModule + TenantModule](#32-配置-prismamodule--tenantmodule)
  - [3.3 注册域配置](#33-注册域配置)
  - [3.4 启动应用](#34-启动应用)
- [4. 核心模块详解](#4-核心模块详解)
  - [4.1 域 CRUD 框架（DomainCrudService）](#41-域-crud-框架domaincrudservice)
  - [4.2 多租户隔离](#42-多租户隔离)
  - [4.3 JWT 认证与 Guard（JWT Authentication and Guard）](#43-jwt-认证与-guard)
  - [4.4 Prisma 数据访问](#44-prisma-数据访问)
  - [4.5 统一响应与异常处理](#45-统一响应与异常处理)
  - [4.6 业务编号生成器（Business Code Generator）](#46-业务编号生成器business-code-generator)
- [5. API 参考](#5-api-参考)
  - [5.1 装饰器（Decorators）](#51-装饰器decorators)
  - [5.2 Guard](#52-guard)
  - [5.3 Interceptor / Filter](#53-interceptor--filter)
  - [5.4 核心 Service](#54-核心-service)
  - [5.5 DTO](#55-dto)
  - [5.6 工具函数（Utility Functions）](#56-工具函数utility-functions)
  - [5.7 异常体系（Domain Errors）](#57-异常体系domain-errors)
- [6. 跨域契约](#6-跨域契约)
- [7. 配置项](#7-配置项)
- [8. 完整示例：物料域接入](#8-完整示例物料域接入)
- [9. 常见问题](#9-常见问题)

---

## 1. 概述

`@pane/server-core` 是模块化单体（Modular Monolith）后端的平台核心层包（Platform Core Package），为所有业务域提供统一的基础设施能力：

| 能力 | 说明 |
|------|------|
| 域 CRUD 框架 | 基于 `DomainConfig` 声明式配置的通用增删改查，自动注入 tenantId（租户标识）、软删除过滤、分页安全、编码唯一性检查 |
| 多租户隔离 | 基于 AsyncLocalStorage（异步本地存储）的请求级租户上下文，Prisma Proxy / Client Extension 自动注入 tenant_id 过滤 |
| JWT 认证 | 双模式支持（RSA 公钥 RS256 + 对称密钥 HS256），`JwtAuthGuard` + `TenantGuard` 两级守卫链 |
| 统一异常 | `DomainException` 体系 + `HttpExceptionFilter`（全局异常过滤器），Prisma 错误自动映射为业务语义码 |
| 应用引导 | `bootstrapApp()` 一行代码完成 Helmet（安全头）、CORS（跨域）、Swagger（API 文档）、全局管道/拦截器配置 |
| 业务编号 | `generateCode()` 基于 PostgreSQL 原子递增的编码生成，格式 `{prefix}{序号}` |

**核心设计原则**：业务域只需声明 `DomainConfig`（有哪些字段、是否软删除、是否生命周期）并可选注册 Hook，框架自动处理 tenantId 注入、软删除过滤、分页、排序、编码唯一性等通用行为。

---

## 2. 架构总览

```
┌──────────────────────────────────────────────────────────────────┐
│                     @pane/server-core                            │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │   Guards      │  │  Interceptor │  │     Services           │ │
│  │ JwtAuthGuard  │  │ Transform    │  │ DomainCrudService      │ │
│  │ TenantGuard   │  │ Decimal      │  │ TenantContextService   │ │
│  │               │  │ TenantFilter │  │ PrismaService          │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬─────────────────┘ │
│         │                  │                  │                   │
│  ┌──────┴──────────────────┴──────────────────┴────────────────┐│
│  │              Decorators（声明式标注）                          ││
│  │  @Public  @SkipTenantGuard  @CurrentUser  @TenantId          ││
│  │  @Permissions  @BypassTenantFilter                           ││
│  └──────────────────────────────────────────────────────────────┘│
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │  Filters      │  │    Pipes     │  │     Helpers            │ │
│  │ HttpException │  │ SmartValid   │  │ generateCode           │ │
│  │               │  │              │  │ isPlatformUser          │ │
│  │               │  │              │  │ buildPrismaQuery        │ │
│  └──────────────┘  └──────────────┘  └────────────────────────┘ │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ Domain Errors │  │  Bootstrap   │  │  Domain Registry       │ │
│  │ EntityNotFound│  │ bootstrapApp │  │ registerDomain         │ │
│  │ DuplicateCode │  │ validateEnv  │  │ getDomainConfig        │ │
│  │ InvalidTrans  │  │              │  │ DOMAIN_REGISTRY        │ │
│  └──────────────┘  └──────────────┘  └────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
        ▲                ▲                    ▲
        │                │                    │
   MDM 域           IAM 域             WMS 域
   (物料/BOM)      (用户/租户)         (仓储/库存)
```

各业务域通过 `registerDomain(key, config)` 注册自身配置，`DomainCrudService` 在运行时根据配置自动派生通用行为。

---

## 3. 快速接入

### 3.1 添加依赖

在业务域的 `package.json` 中添加：

```json
{
  "dependencies": {
    "@pane/server-core": "workspace:*"
  }
}
```

然后运行：

```bash
pnpm install
```

### 3.2 配置 PrismaModule + TenantModule

在 `AppModule` 中导入核心模块并配置租户隔离：

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  PrismaModule,
  TenantModule,
  JwtAuthGuard,
  TenantGuard,
  PLATFORM_MODULE_TOKENS,
} from '@pane/server-core';
import { itemDomainConfig } from './domains/mdm/item.domain-config';

@Module({
  imports: [
    PrismaModule,
    TenantModule.forRoot({
      isolatedModels: ['item', 'bom', 'bomStep', 'characteristic'],
      tenantIdFieldMap: {
        // 默认 tenant_id，自定义映射可在此覆盖
      },
    }),
    // ... 业务域模块
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    // 如需平台模块白名单（TenantGuard 自动跳过这些模块的 Controller）
    { provide: PLATFORM_MODULE_TOKENS, useValue: [] },
  ],
})
export class AppModule {}
```

### 3.3 注册域配置

在业务域的模块文件顶部声明式注册：

```typescript
// src/domains/mdm/item.domain-config.ts
import type { DomainConfig } from '@pane/server-core';

export const ITEM_DOMAIN: DomainConfig = {
  model: 'item',                    // Prisma model 名称（Prisma model name，camelCase）
  entityType: 'Item',               // 实体类型名（Entity type name，PascalCase）
  displayName: '物料',
  lifecycle: true,                  // 支持发布生命周期（Publish lifecycle，DRAFT→PUBLISHED→ARCHIVED）
  softDelete: true,                 // 有 deletedAt 字段（Soft delete field）
  extensions: true,                 // 有 extensions JSONB 字段
  searchFields: ['code', 'name', 'spec'], // 模糊搜索字段（Search fields）
  tree: false,
  sortableFields: ['code', 'name', 'createdAt', 'updatedAt'],
  defaultSort: 'createdAt',
  defaultSortDir: 'desc',
  revision: true,                   // 有 revision 版本号字段
  hasActiveFlag: true,              // 有 isActive 启停字段
};
```

```typescript
// src/domains/mdm/item.module.ts
import { Module } from '@nestjs/common';
import { registerDomain } from '@pane/server-core';
import { ITEM_DOMAIN } from './item.domain-config';
import { ItemService } from './item.service';
import { ItemController } from './item.controller';

// 声明式注册：模块加载时自动注册到平台
registerDomain('item', ITEM_DOMAIN);

@Module({
  providers: [ItemService],
  controllers: [ItemController],
})
export class ItemModule {}
```

### 3.4 启动应用

使用 `bootstrapApp()` 一行代码完成所有基础设施配置：

```typescript
// src/main.ts
import { AppModule } from './app.module';
import { bootstrapApp } from '@pane/server-core';

bootstrapApp(AppModule, {
  title: 'MDM 主数据管理',
  description: '制造业 SaaS 主数据管理 API',
  version: '1.0.0',
  defaultPort: 3001,
  globalPrefix: 'mdm',
  requiredEnv: ['DATABASE_URL', 'JWT_SECRET', 'JWT_PUBLIC_KEY'],
});
```

---

## 4. 核心模块详解

### 4.1 域 CRUD 框架（DomainCrudService）

`DomainCrudService` 是业务域服务的基座。域 Service 通过 DI 注入此服务，不直接操作 `PrismaService`。

**核心能力**：

| 操作 | 方法 | 自动保障 |
|------|------|---------|
| 分页列表 | `findAll(config, params, hooks?, include?)` | tenantId 注入 + 软删除过滤 + 搜索 + 排序 + 分页 |
| 单条查询 | `findById(config, id, include?)` | tenantId + 软删除 + 存在性校验 |
| 创建 | `create(config, data, hooks?, options?)` | ULID 主键 + tenantId 注入 + 编码唯一性 + lifecycle 初始化 |
| 更新 | `update(config, id, data, hooks?, options?)` | 存在性 + 编码唯一性 + Hook |
| 删除 | `delete(config, id, hooks?, options?)` | 存在性 + 软删除/物理删除 + Hook |
| 批量删除 | `batchDelete(config, ids, hooks?, options?)` | 逐条执行，统计成功/失败 |
| 批量创建 | `bulkCreate(modelName, data, options?)` | tenantId 注入，不走单条 Hook |
| 批量删除 | `bulkDelete(modelName, where, options?)` | tenantId 注入，物理删除 |
| Upsert | `upsert(config, where, create, update, options?)` | tenantId + lifecycle 初始化 |
| 发布 | `publish(config, id, hooks?, operatorId?, operatorName?)` | 状态校验（DRAFT→PUBLISHED） + 审计事件 |
| 归档 | `archive(config, id, reason?, hooks?, operatorId?, operatorName?)` | 状态校验（PUBLISHED→ARCHIVED） + 审计事件 |
| 撤回草稿 | `revertToDraft(config, id, hooks?, operatorId?, operatorName?)` | 状态校验（非 DRAFT→DRAFT） + 审计事件 |

**分页安全**：
- 分页模式：pageSize ∈ [1, 200]，默认 20
- 全量模式（all=true）：硬上限 2000 条
- 仅计数（countOnly=true）：只返回 total，不查数据

**Hook 机制**：域逻辑通过 `DomainHooks` 接口在标准 CRUD 流程中插入前/后处理：

```typescript
const hooks: DomainHooks<Item> = {
  beforeCreate: async (data, tx) => {
    // 校验/丰富数据，抛异常可阻断创建
  },
  afterCreate: async (entity, tx) => {
    // 级联操作（如创建默认工序）
  },
  beforeDelete: async (id, tx) => {
    // 引用完整性校验
  },
  getDefaultInclude: () => ({ category: true }), // 列表查询默认关联
  afterList: async (entities) => {
    // 后处理（如解析引用名称）
  },
};
```

**写操作 Hook 保证事务一致性**：所有写侧 Hook 的 `tx` 参数由框架传入事务客户端，Hook 内的写操作必须使用 `tx`，不得使用 `PrismaService` 实例。

### 4.2 多租户隔离

基于 `AsyncLocalStorage`（异步本地存储）的请求级租户上下文，无需手动传递 tenantId。

**执行链路**：

```
请求 → TenantMiddleware(创建 ALS 上下文，tenantId=null)
     → JwtAuthGuard(解析 JWT，注入 request.user)
     → TenantGuard(校验 tenantId，写入 request.tenantContext + ALS store)
     → TenantFilterInterceptor(读 tenantContext，更新 ALS store + 检查 @BypassTenantFilter)
     → Controller/Service → PrismaService Proxy(读 ALS store，自动注入 tenant_id)
```

**租户 ID 来源**：
- 普通租户用户：JWT payload 的 `tenantId` 字段
- 平台管理员（Platform Admin）：必须通过 `X-Tenant-Id` 请求头指定（`scope === 'platform'` 时强制要求）

**跳过隔离的方式**：

| 方式 | 场景 | 说明 |
|------|------|------|
| `@BypassTenantFilter()` | 方法级跳过 Prisma 自动过滤 | Prisma 查询不注入 tenant_id |
| `@SkipTenantGuard()` | 方法级跳过租户守卫 | TenantGuard 不校验 tenantId |
| `tenantContext.runWithoutTenant()` | 代码块级跳过 | 包裹的 Prisma 操作不注入 tenant_id |
| `@Public()` | 公开接口 | 同时跳过 JWT 认证和租户守卫 |

### 4.3 JWT 认证与 Guard（JWT Authentication and Guard）

**JwtAuthGuard**：
- 双模式支持：优先 RSA 公钥（RS256），回退到对称密钥（HS256）
- `AUTH_DISABLED=true` 时注入默认开发用户（仅限开发环境）
- 自动放行 CORS 预检请求（OPTIONS）
- `@Public()` 装饰器标记的接口免认证

**TenantGuard**：
- 校验 tenantId 格式（ULID 26 位或 UUID 36 位）
- 平台用户必须提供 `X-Tenant-Id` 请求头
- 普通用户的 JWT tenantId 与 X-Tenant-Id 不匹配时拒绝（403）
- 支持 `PLATFORM_MODULE_TOKENS` 注册平台模块，其 Controller 自动跳过租户守卫

**Guard 推荐注册顺序**：

```typescript
providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },    // ① JWT 认证
  { provide: APP_GUARD, useClass: TenantGuard },      // ② 租户校验
  // 可选：权限守卫（如 MenuAccessGuard / OperationGuard）
],
```

### 4.4 Prisma 数据访问

**PrismaService**：
- 继承 `PrismaClient`，自动启用租户隔离 Proxy
- 连接重试：最多 10 次，递增延迟（5s × attempt）
- `DEBUG_SQL=true` 时输出 SQL 参数和耗时
- `DecimalInterceptor` 自动转换 Prisma Decimal 为 JavaScript number

**PrismaModule**：全局模块，注册 `PrismaService`，所有域可直接注入。

### 4.5 统一响应与异常处理

**TransformInterceptor**：所有响应自动包装为：

```typescript
interface TransformedResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;  // ISO 8601 格式
}
```

**HttpExceptionFilter**（全局异常过滤器）：
- `DomainException` 体系：语义化错误码 + HTTP 状态码
- Prisma 错误自动映射：P2002→DUPLICATE_RECORD、P2003→REFERENCE_CONFLICT、P2025→RECORD_NOT_FOUND
- 错误响应格式：`{ error: { code, message, details? } }`

### 4.6 业务编号生成器（Business Code Generator）

`generateCode()` 基于 PostgreSQL 原子递增生成格式化编号：

```typescript
import { generateCode, PrismaService } from '@pane/server-core';

// 在事务中使用
const itemCode = await generateCode(
  tx,           // Prisma 事务客户端（Prisma transaction client）
  'Item',       // code_sequences 的 key
  'ITM',        // 前缀（Prefix）
  6,            // 序号位数（Pad length，默认 6）
  'items',      // 目标物理表名（Target physical table name）
  'code',       // 编码列名（Code column name，默认 'code'）
  true,         // 是否软删除（Has soft delete，默认 true）
);
// → 'ITM000042'
```

---

## 5. API 参考

### 5.1 装饰器（Decorators）

| 装饰器 | 类型 | 签名 | 说明 |
|--------|------|------|------|
| `@Public()` | Method/Class | `() => void` | 标记接口免 JWT 认证和租户守卫 |
| `@SkipTenantGuard()` | Method/Class | `() => void` | 标记接口跳过 TenantGuard 校验 |
| `@CurrentUser()` | Parameter | `() => RequestUser` | 提取 request.user |
| `@TenantId()` | Parameter | `() => string` | 提取 request.tenantContext.tenantId |
| `@Permissions(...)` | Method/Class | `(perms: string[]) => void` | 声明所需权限码（供权限 Guard 消费） |
| `@BypassTenantFilter()` | Method | `() => void` | 标记方法跳过 Prisma 自动租户过滤 |

### 5.2 Guard

#### JwtAuthGuard

继承 `AuthGuard('jwt')`（Passport JWT 守卫），扩展：
- 放行 OPTIONS 预检请求
- `AUTH_DISABLED=true` 时注入开发用户
- `@Public()` 标记的接口免认证

#### TenantGuard

实现 `CanActivate`（NestJS 守卫接口），职责：
- 解析并校验 tenantId（JWT payload 或 X-Tenant-Id 请求头）
- 平台用户（`scope === 'platform'`）强制要求 X-Tenant-Id
- 将 tenantId 写入 `request.tenantContext` 和 ALS store

### 5.3 Interceptor / Filter

#### TransformInterceptor

```typescript
class TransformInterceptor<T> implements NestInterceptor<T, TransformedResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<TransformedResponse<T>>;
}
// 输出格式：{ success: true, data: T, timestamp: string }
```

#### DecimalInterceptor

将 Prisma Decimal 对象自动转换为 JavaScript number，避免前端收到字符串。

#### TenantFilterInterceptor

在 Guard 之后更新 ALS store，检查 `@BypassTenantFilter()` 标记。

#### HttpExceptionFilter

```typescript
class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void;
}
// 输出格式：{ error: { code: string, message: string, details?: unknown } }
```

Prisma 错误映射表：

| Prisma 错误码 | HTTP 状态 | 业务码 | 说明 |
|---------------|----------|--------|------|
| P2002 | 409 | DUPLICATE_RECORD | 数据重复 |
| P2003 | 409 | REFERENCE_CONFLICT | 引用冲突，不可删除 |
| P2025 | 404 | RECORD_NOT_FOUND | 记录不存在 |

### 5.4 核心 Service

#### DomainCrudService

```typescript
class DomainCrudService {
  findAll<T>(config: DomainConfig, params?: QueryParams, hooks?: DomainHooks<T>, include?: Record<string, unknown>): Promise<ListResponse<T>>;
  findById<T>(config: DomainConfig, id: string, include?: Record<string, unknown>): Promise<T>;
  create<T>(config: DomainConfig, data: object, hooks?: DomainHooks<T>, options?: WriteOptions): Promise<T>;
  update<T>(config: DomainConfig, id: string, data: object, hooks?: DomainHooks<T>, options?: WriteOptions): Promise<T>;
  delete<T>(config: DomainConfig, id: string, hooks?: DomainHooks<T>, options?: WriteOptions): Promise<void>;
  batchDelete<T>(config: DomainConfig, ids: string[], hooks?: DomainHooks<T>, options?: WriteOptions): Promise<{ success: number; failed: number }>;
  bulkCreate(modelName: string, data: Record<string, unknown>[], options?: WriteOptions & { skipDuplicates?: boolean }): Promise<{ count: number }>;
  bulkDelete(modelName: string, where: Record<string, unknown>, options?: WriteOptions): Promise<{ count: number }>;
  upsert<T>(config: DomainConfig, where: Record<string, unknown>, create: Record<string, unknown>, update: Record<string, unknown>, options?: WriteOptions): Promise<T>;
  publish<T>(config: DomainConfig, id: string, hooks?: DomainHooks<T>, operatorId?: string, operatorName?: string): Promise<T>;
  archive<T>(config: DomainConfig, id: string, reason?: string, hooks?: DomainHooks<T>, operatorId?: string, operatorName?: string): Promise<T>;
  revertToDraft<T>(config: DomainConfig, id: string, hooks?: DomainHooks<T>, operatorId?: string, operatorName?: string): Promise<T>;
}
```

#### TenantContextService

```typescript
class TenantContextService {
  run<T>(tenantId: string | null, callback: () => T): T;
  runWithoutTenant<T>(callback: () => T): T;
  getCurrentTenantId(): string | null;
  shouldBypass(): boolean;   // fail-closed：无 ALS 上下文 = 不跳过
  isInRequestContext(): boolean;
}
```

#### DomainHooks

```typescript
interface DomainHooks<T = unknown> {
  beforeCreate?(data: Record<string, unknown>, tx: PrismaTransactionClient): Promise<void>;
  afterCreate?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  beforeUpdate?(id: string, data: Record<string, unknown>, tx: PrismaTransactionClient): Promise<void>;
  afterUpdate?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  beforeDelete?(id: string, tx: PrismaTransactionClient): Promise<void>;
  afterDelete?(id: string, tx: PrismaTransactionClient): Promise<void>;
  beforePublish?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  afterPublish?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  beforeArchive?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  afterArchive?(entity: T, tx: PrismaTransactionClient): Promise<void>;
  getDefaultInclude?(): Record<string, unknown>;
  afterList?(entities: T[]): Promise<T[]>;
}
```

### 5.5 DTO

#### DomainQueryInput

```typescript
class DomainQueryInput {
  all?: boolean;        // 全量加载模式（硬上限 2000）
  countOnly?: boolean;  // 仅计数模式
  page?: number;        // 页码，默认 1
  pageSize?: number;    // 每页条数，默认 20，上限 200
  search?: string;      // 模糊搜索关键词
  sortBy?: string;      // 排序字段
  sortOrder?: 'asc' | 'desc';  // 排序方向
  publishStatus?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'DEPRECATED';  // 发布状态筛选
}
```

#### PaginationDto

通用分页查询 DTO，与 `DomainQueryInput` 类似但不含 `all` 和 `countOnly`。

#### BatchDeleteDto

```typescript
class BatchDeleteDto {
  ids: string[];  // 待删除的 ID 列表
}
```

### 5.6 工具函数（Utility Functions）

#### Domain Registry

```typescript
registerDomain(key: string, config: DomainConfig): void;
getDomainConfig(key: string): DomainConfig | undefined;
getRegisteredDomains(): Readonly<Record<string, DomainConfig>>;
getLifecycleDomains(): DomainConfig[];       // 所有 lifecycle=true 的域
getSoftDeleteModels(): string[];             // 所有 softDelete=true 的 Prisma model
getTenantIsolatedDomainModels(): string[];   // 所有已注册域的 Prisma model
DOMAIN_REGISTRY: Readonly<Record<string, DomainConfig>>;  // Proxy 实时视图
```

#### generateCode

```typescript
generateCode(
  prisma: CodeSequencePrismaClient,
  key: string,        // code_sequences 表的 key（如 'Item'）
  prefix: string,     // 编码前缀（如 'ITM'）（Code prefix）
  padLength: number,  // 序号位数（默认 6）（Pad length）
  tableName: string,  // 目标物理表名（如 'items'）（Target table name）
  codeColumn?: string, // 编码列名（默认 'code'）（Code column name）
  hasSoftDelete?: boolean, // 是否软删除（默认 true）（Has soft delete）
): Promise<string>;
```

#### isPlatformUser

```typescript
function isPlatformUser(user: RequestUser): boolean;
// 单一判定源：user.scope === 'platform'
```

#### buildPrismaQuery / serializePrismaRecord

```typescript
buildPrismaQuery(params: Record<string, unknown>, allowedFields: string[]): Record<string, unknown>;
serializePrismaRecord(record: Record<string, unknown>): Record<string, unknown>;
```

### 5.7 异常体系（Domain Errors）

| 异常类 | 错误码 | HTTP 状态 | 说明 |
|--------|--------|----------|------|
| `DomainException` | 自定义 | 400（默认） | 基类：语义化错误码 + 消息 + 可选 details |
| `EntityNotFoundException` | ENTITY_NOT_FOUND | 404 | 实体不存在或已删除 |
| `DuplicateCodeException` | DUPLICATE_CODE | 409 | 编码重复 |
| `InvalidStateTransitionException` | INVALID_STATE_TRANSITION | 422 | 状态转换非法 |
| `ReferenceConflictException` | REFERENCE_CONFLICT | 409 | 引用完整性冲突 |
| `DomainValidationException` | 自定义 | 422 | 域校验失败（Hook 抛出） |
| `ExtensionValidationException` | EXTENSION_VALIDATION_FAILED | 422 | 扩展字段校验失败 |

---

## 6. 跨域契约

### PLATFORM_MODULE_TOKENS

```typescript
const PLATFORM_MODULE_TOKENS: unique symbol;
// 用途：注册平台模块列表，TenantGuard 自动跳过这些模块的 Controller
```

使用示例：

```typescript
import { PLATFORM_MODULE_TOKENS } from '@pane/server-core';

@Module({
  providers: [
    { provide: PLATFORM_MODULE_TOKENS, useValue: [PlatformAdminModule] },
  ],
})
export class AppModule {}
```

### DOMAIN_HOOKS

```typescript
const DOMAIN_HOOKS: unique symbol;
// 用途：域 Hook 实现通过此 Token 注入到 DomainCrudService
```

---

## 7. 配置项

### 环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `DATABASE_URL` | 是 | PostgreSQL 连接字符串 |
| `JWT_SECRET` | 是* | JWT 对称密钥（HS256 模式） |
| `JWT_PUBLIC_KEY` | 是* | RSA 公钥（RS256 模式，优先） |
| `JWT_EXPIRATION` | 否 | JWT 过期时间（默认 `2h`） |
| `CORS_ORIGINS` | 否 | CORS 允许来源（逗号分隔，默认 `http://localhost:3000`） |
| `AUTH_DISABLED` | 否 | 跳过 JWT 认证（仅开发环境，值 `true`） |
| `DEV_TENANT_ID` | 否 | 开发模式默认租户 ID（Development default tenant ID） |
| `DEBUG_SQL` | 否 | 输出 SQL 日志（值 `1` 或 `true`） |
| `PORT` | 否 | 服务端口（默认 `3001`） |

> *`JWT_SECRET` 和 `JWT_PUBLIC_KEY` 至少需提供一个。优先使用 RSA 公钥。

### TenantModule.forRoot 参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `isolatedModels` | `string[]` | 是 | 需要租户隔离的 Prisma model 名称列表（camelCase） |
| `tenantIdFieldMap` | `Record<string, string>` | 否 | 各 model 的 tenantId 字段名映射（默认 `tenant_id`） |

### DomainConfig 字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `model` | `string` | 是 | Prisma model 名称（camelCase） |
| `entityType` | `string` | 是 | 实体类型名（PascalCase） |
| `displayName` | `string` | 是 | 中文显示名 |
| `lifecycle` | `boolean` | 是 | 是否支持发布生命周期 |
| `softDelete` | `boolean` | 是 | 是否有 deletedAt 字段 |
| `extensions` | `boolean` | 是 | 是否有 extensions JSONB 字段 |
| `searchFields` | `string[]` | 是 | 可搜索字段列表 |
| `tree` | `boolean` | 否 | 是否为树结构（parentId 自引用） |
| `sortableFields` | `string[]` | 否 | 排序字段白名单 |
| `defaultSort` | `string` | 否 | 默认排序字段 |
| `defaultSortDir` | `'asc' | 'desc'` | 否 | 默认排序方向 |
| `revision` | `boolean` | 否 | 是否有 revision 版本号 |
| `hasActiveFlag` | `boolean` | 否 | 是否有 isActive 启停字段 |
| `tenantField` | `string` | 否 | 租户字段名（默认 `tenantId`） |

### bootstrapApp 参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `title` | `string` | 是 | Swagger 文档标题 |
| `description` | `string` | 是 | Swagger 文档描述 |
| `version` | `string` | 否 | API 版本（默认 `0.1.0`） |
| `defaultPort` | `number` | 否 | 服务端口（默认 `3001`） |
| `globalPrefix` | `string` | 否 | 全局路由前缀（如 `mdm`、`iam`） |
| `requiredEnv` | `string[]` | 否 | 启动前必须存在的环境变量列表 |
| `wsAdapter` | `Function` | 否 | WebSocket 适配器工厂 |

---

## 8. 完整示例：物料域接入

### 目录结构

```
apps/server/src/domains/mdm/item/
├── item.domain-config.ts   # 声明式域配置
├── item.service.ts          # 业务服务（注入 DomainCrudService）
├── item.controller.ts       # 控制器
├── item.module.ts           # NestJS 模块
└── hooks/
    └── item-hooks.ts        # Hook 实现
```

### item.domain-config.ts

```typescript
import type { DomainConfig } from '@pane/server-core';

export const ITEM_DOMAIN: DomainConfig = {
  model: 'item',
  entityType: 'Item',
  displayName: '物料',
  lifecycle: true,
  softDelete: true,
  extensions: true,
  searchFields: ['code', 'name', 'spec'],
  sortableFields: ['code', 'name', 'createdAt', 'updatedAt'],
  defaultSort: 'createdAt',
  defaultSortDir: 'desc',
  revision: true,
  hasActiveFlag: true,
};
```

### item.module.ts

```typescript
import { Module } from '@nestjs/common';
import { registerDomain } from '@pane/server-core';
import { ITEM_DOMAIN } from './item.domain-config';
import { ItemService } from './item.service';
import { ItemController } from './item.controller';

registerDomain('item', ITEM_DOMAIN);

@Module({
  providers: [ItemService],
  controllers: [ItemController],
})
export class ItemModule {}
```

### item.service.ts

```typescript
import { Injectable } from '@nestjs/common';
import { DomainCrudService, type DomainHooks } from '@pane/server-core';
import { ITEM_DOMAIN } from './item.domain-config';
import type { Item } from '@prisma/client';

@Injectable()
export class ItemService {
  constructor(private readonly crud: DomainCrudService) {}

  async findAll(params?: Record<string, unknown>) {
    return this.crud.findAll<Item>(ITEM_DOMAIN, params);
  }

  async findById(id: string) {
    return this.crud.findById<Item>(ITEM_DOMAIN, id, { category: true });
  }

  async create(data: Record<string, unknown>) {
    return this.crud.create<Item>(ITEM_DOMAIN, data);
  }

  async update(id: string, data: Record<string, unknown>) {
    return this.crud.update<Item>(ITEM_DOMAIN, id, data);
  }

  async delete(id: string) {
    return this.crud.delete(ITEM_DOMAIN, id);
  }

  async publish(id: string, operatorId?: string) {
    return this.crud.publish<Item>(ITEM_DOMAIN, id, undefined, operatorId);
  }

  async archive(id: string, reason?: string) {
    return this.crud.archive<Item>(ITEM_DOMAIN, id, reason);
  }
}
```

### item.controller.ts

```typescript
import { Controller, Get, Post, Param, Body, Query, Req } from '@nestjs/common';
import { CurrentUser, TenantId } from '@pane/server-core';
import { ItemService } from './item.service';
import { DomainQueryInput } from '@pane/server-core';

@Controller('items')
export class ItemController {
  constructor(private readonly service: ItemService) {}

  @Get()
  findAll(@Query() query: DomainQueryInput) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post()
  create(@Body() dto: CreateItemDto, @CurrentUser() user: RequestUser, @TenantId() tenantId: string) {
    return this.service.create({ ...dto, createdBy: user.id });
  }

  @Post(':id/publish')
  publish(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.publish(id, user.id);
  }
}
```

---

## 9. 常见问题

### Q1: DomainCrudService 如何自动注入 tenantId？

`DomainCrudService` 通过 `TenantContextService.getCurrentTenantId()` 获取当前请求的租户 ID。如果 ALS 上下文为空（如 `@SkipTenantGuard()` 跳过了租户守卫），会降级为 `PLATFORM_TENANT_ID`（平台级租户 ID）。

### Q2: 如何在 Service 中执行跨租户查询？

```typescript
const allItems = await this.tenantContext.runWithoutTenant(async () => {
  return this.prisma.item.findMany();
});
```

或使用 `@BypassTenantFilter()` + `@SkipTenantGuard()` 装饰器组合。

### Q3: Hook 中的 `tx` 参数能否使用 `this.prisma`？

不能。写侧 Hook 运行在事务上下文中，必须使用框架传入的 `tx` 参数。使用 `this.prisma` 的操作不在同一事务中，Hook 失败时无法级联回滚。

### Q4: `@TenantId()` 装饰器获取不到值时怎么办？

`@TenantId()` 要求 `TenantGuard` 已激活并设置了 `request.tenantContext`。如果接口不需要租户守卫（如公开接口），应使用 `@SkipTenantGuard()` 而非 `@TenantId()`。

### Q5: 分页查询为什么有 2000 的硬上限？

全量模式（`all=true`）用于树结构、下拉选择器等场景，硬上限防止误用导致内存溢出。如果确实需要超过 2000 条，应使用游标分页或流式处理。

### Q6: `generateCode()` 在事务中如何使用？

传入事务客户端作为第一个参数：

```typescript
await this.prisma.$transaction(async (tx) => {
  const code = await generateCode(tx, 'Item', 'ITM', 6, 'items');
  return tx.item.create({ data: { code, ... } });
});
```

### Q7: CORS 如何配置通配符域名？

`CORS_ORIGINS` 支持通配符子域名，如 `http://*.localhost:3006`，自动转换为正则匹配。多个来源用逗号分隔。

### Q8: 如何让平台管理员的 Controller 跳过租户守卫？

通过 `PLATFORM_MODULE_TOKENS` 注册平台模块：

```typescript
providers: [
  { provide: PLATFORM_MODULE_TOKENS, useValue: [PlatformAdminModule, BiEngineModule] },
],
```

TenantGuard 会在 `onModuleInit` 时收集这些模块的所有 Controller 并自动跳过。