# 租户隔离配置使用指南

## 概述

`TenantModule` 使用 `forRoot()` 方法实现配置注入，每个系统可以独立配置自己的租户隔离模型列表，实现完全解耦。

## 基本使用

### 1. 在 AppModule 中配置

```typescript
import { Module } from '@nestjs/common';
import { TenantModule, PrismaModule } from '@pane/server-core';

@Module({
  imports: [
    PrismaModule,
    
    // 配置当前系统的租户隔离模型
    TenantModule.forRoot({
      isolatedModels: [
        'salesOrder',
        'salesOrderItem',
        'orderSetting',
        // ... 添加需要隔离的 model
      ],
      tenantIdFieldMap: {
        // 自定义字段名（可选，默认为 'tenant_id'）
        sample: 'tenantId',
      },
    }),
    
    // 其他模块...
  ],
})
export class AppModule {}
```

### 2. 配置项说明

#### `isolatedModels: string[]`

需要自动租户隔离的 Prisma Model 列表（使用 camelCase 格式）。

- 只有在此列表中的 model 才会被自动注入 `tenant_id` 过滤条件
- 其他 model 不受影响，正常执行查询

#### `tenantIdFieldMap?: Record<string, string>`

自定义 model 的 tenantId 字段名映射。

- 默认字段名：`'tenant_id'`（snake_case）
- 如果某个 model 使用不同的字段名（如 `tenantId`），在此处覆盖

```typescript
tenantIdFieldMap: {
  sample: 'tenantId',      // sample model 使用 tenantId
  customModel: 'tenantId', // 其他自定义字段
}
```

## 多系统示例

### 系统 A：订单管理系统（OMS）

```typescript
TenantModule.forRoot({
  isolatedModels: [
    'salesOrder',
    'salesOrderItem',
    'salesOrderItemBom',
    'salesOrderItemCraft',
    'salesOrderLog',
    'orderSetting',
    'shippingSchedule',
  ],
  tenantIdFieldMap: {
    sample: 'tenantId',
  },
})
```

### 系统 B：财务管理系统（FMS）

```typescript
TenantModule.forRoot({
  isolatedModels: [
    'invoice',
    'payment',
    'receivableBill',
    'partnerLedger',
  ],
  tenantIdFieldMap: {}, // 全部使用默认的 'tenant_id'
})
```

### 系统 C：用户管理系统（UMS）

```typescript
TenantModule.forRoot({
  isolatedModels: [
    'user',
    'userProfile',
    'userSetting',
  ],
  tenantIdFieldMap: {
    user: 'tenantId',
    userProfile: 'tenantId',
  },
})
```

## 特性

### ✅ 自动租户隔离

配置后，所有列出的 model 的查询/写入操作会自动注入 `tenant_id` 条件：

```typescript
// 无需手动传 tenantId
const orders = await this.prisma.salesOrder.findMany({
  where: { status: 'PENDING' }
});
// 实际执行的 SQL: WHERE status = 'PENDING' AND tenant_id = '当前租户ID'
```

### ✅ 跳过过滤

#### 方式 1：Controller 级别（装饰器）

```typescript
import { BypassTenantFilter, SkipTenantGuard } from '@pane/server-core';

@Get('cross-tenant/stats')
@BypassTenantFilter()  // 跳过租户过滤
@SkipTenantGuard()     // 跳过 Guard 校验
async getGlobalStats() {
  return this.service.getGlobalStats();
}
```

#### 方式 2：代码块级别

```typescript
import { TenantContextService } from '@pane/server-core';

@Injectable()
export class StatsService {
  constructor(private tenantContext: TenantContextService) {}

  async getGlobalStats() {
    // 临时跳过租户过滤
    return this.tenantContext.runWithoutTenant(async () => {
      return this.prisma.salesOrder.findMany(); // 查所有租户
    });
  }
}
```

### ✅ 动态添加 Model

运行时可以通过修改配置来添加新的 model（需要重启服务）：

```typescript
// 在 tenant-models.config.ts 中
// 或使用全局配置
globalThis.__TENANT_ISOLATION_CONFIG__.isolatedModels.push('newModel');
```

## 架构优势

### 🎯 解耦设计

- **Core 层**：提供通用的租户隔离机制（`TenantModule`）
- **应用层**：每个系统独立配置自己的 model 列表
- **零侵入**：不需要修改 core 层代码即可适配不同系统

### 📦 类型安全

```typescript
import type { TenantIsolationConfig } from '@pane/server-core';

const config: TenantIsolationConfig = {
  isolatedModels: ['salesOrder'],
  tenantIdFieldMap: { sample: 'tenantId' },
};
```

### 🔄 向后兼容

旧版常量仍然可用（标记为 `@deprecated`）：

```typescript
// 旧版（不推荐）
import { TENANT_ISOLATED_MODELS } from '@pane/server-core';

// 新版（推荐）
import { getTenantIsolatedModels } from '@pane/server-core';
```

## 常见问题

### Q: 可以不启用自动租户隔离吗？

A: 可以，不导入 `TenantModule` 或传入空列表：

```typescript
TenantModule.forRoot({
  isolatedModels: [], // 不启用自动隔离
})
```

### Q: 如何查看哪些 model 被隔离了？

A: 使用工具函数：

```typescript
import { getTenantIsolatedModels, isTenantIsolatedModel } from '@pane/server-core';

const models = getTenantIsolatedModels(); // ['salesOrder', ...]
const isIsolated = isTenantIsolatedModel('salesOrder'); // true
```

### Q: 配置什么时候生效？

A: 在 `TenantModule.forRoot()` 调用时立即生效。确保在 `AppModule` 的 `imports` 中第一个导入。

## 迁移指南

### 从旧版迁移

**旧版（hardcoded）：**
```typescript
// packages/pane-packages/server-core/src/tenant/tenant-models.config.ts
export const TENANT_ISOLATED_MODELS = ['salesOrder', 'orderSetting', ...];
```

**新版（动态配置）：**
```typescript
// apps/server/src/app.module.ts
TenantModule.forRoot({
  isolatedModels: ['salesOrder', 'orderSetting', ...],
})
```

**迁移步骤：**
1. 在 `AppModule` 中添加 `TenantModule.forRoot({ ... })`
2. 将 `TENANT_ISOLATED_MODELS` 的内容复制到 `isolatedModels`
3. 删除 `tenant-models.config.ts` 中的硬编码数组（已保留为兼容）
4. 编译并测试

## 相关文件

- `tenant.module.ts` - TenantModule 定义（含 forRoot）
- `tenant-models.config.ts` - 配置读取工具函数
- `prisma.service.ts` - Prisma Proxy 实现
- `tenant-context.service.ts` - 租户上下文管理
