# @pane/metadata-engine

> EAV（Entity-Attribute-Value）元数据引擎，提供特征定义、特征绑定、特征值与 Schema 动态解析能力。

## 概述

`@pane/metadata-engine` 是平台核心层包，负责 EAV（Entity-Attribute-Value）建模的完整生命周期：从特征定义（Characteristic）的创建与管理，到特征与分类/类型的绑定（CharacteristicAssignment），再到实例级特征值的读写（CharacteristicValue），以及基于树形继承的 Schema 动态解析（Live Inheritance）。

核心设计原则：
- **平台租户隔离**：所有特征定义、绑定使用 `PLATFORM_TENANT_ID`，确保平台级数据与租户数据隔离
- **分类/类型级 Schema + 实例级 Value**：绑定（Assignment）定义在分类/类型层级，值（Value）写在实例层级，两层分离保证 schema 稳定性
- **Live Inheritance（就近继承）**：沿类型层级树向上收集绑定，nearest-ancestor-wins 去重，子分类可覆盖父分类的特征定义
- **平台写权限断言**：通过 `INDUSTRY_FILTER_PROVIDER` 可选注入 `assertPlatformWriter`，未注入时写操作不受限制

## 架构

```
┌─────────────────────────────────────────────────────────┐
│              MetadataEngineModule (根模块)               │
│                                                         │
│  ┌────────────────────┐  ┌──────────────────────────┐  │
│  │ CharacteristicsMod │  │ CharacteristicOptionsMod │  │
│  │ (特征定义 CRUD)     │  │ (特征选项 CRUD)          │  │
│  │  - findAll/create   │  │  - CRUD for enum values  │  │
│  │  - simpleCreate     │  │                          │  │
│  │  - publish/archive  │  │                          │  │
│  └────────────────────┘  └──────────────────────────┘  │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │              CharBindingsModule                   │   │
│  │  CharBindingsService (绑定 CRUD + 批量 + 继承)    │   │
│  │  CharValuesService     (实例级特征值 CRUD)        │   │
│  │  CharacteristicResolutionService (Schema 解析)    │   │
│  │    - resolveSchema       (仅 schema)              │   │
│  │    - resolveWithValues   (schema + values)        │   │
│  │    - batchResolveWithValues (批量优化)            │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │  跨域契约 / 内部工具                              │   │
│  │  INDUSTRY_FILTER_PROVIDER (平台写权限断言)     │   │
│  │  createAutoCodeBeforeCreate (自动编码钩子)        │   │
│  │  createRefCheckBeforeDelete (引用检查钩子)        │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

**数据流向：**

1. 平台管理员创建 `Characteristic`（特征定义） → 可选关联 `CharacteristicOption`（枚举选项）
2. 将特征绑定到分类/类型 → `CharacteristicAssignment`（ITEM_CATEGORY / OPERATION_TYPE / WORK_CENTER_TYPE / EQUIPMENT_TYPE）
3. 实例（物料/工序/工作中心/设备）继承类型层 schema → `CharacteristicResolutionService.resolveWithValues()`
4. 用户填写实例级特征值 → `CharacteristicValue`

## 快速接入

### 安装与配置

```typescript
// 1. 在宿主应用 AppModule 中导入 MetadataEngineModule
import { MetadataEngineModule } from '@pane/metadata-engine';

@Module({
  imports: [
    MetadataEngineModule,  // 聚合 CharacteristicsModule + CharacteristicOptionsModule + CharBindingsModule
  ],
})
export class AppModule {}
```

### 平台写权限断言（可选注入）

如果业务域需要对特征写操作执行平台级权限断言，注入 `INDUSTRY_FILTER_PROVIDER`：

```typescript
import { MetadataEngineModule, INDUSTRY_FILTER_PROVIDER, IIndustryFilterProvider } from '@pane/metadata-engine';
import { Module } from '@nestjs/common';

@Injectable()
export class MdmIndustryFilterProvider implements IIndustryFilterProvider {
  // 行业模型已移除，过滤方法均为 no-op
  resolveIndustryContext(_user: IndustryAwareUser | undefined): Promise<IndustryFilterContext> {
    return Promise.resolve({ isPlatform: true, tenantIndustryId: null });
  }

  buildCharacteristicIndustryFilters(_ctx: IndustryFilterContext): Record<string, unknown> {
    return {};
  }

  buildCharacteristicOptionIndustryFilters(_ctx: IndustryFilterContext): Record<string, unknown> {
    return {};
  }

  assertPlatformWriter(user: IndustryAwareUser | undefined): void {
    if (user?.scope !== 'platform') throw new ForbiddenException('仅平台管理员可操作');
  }
}

@Module({
  imports: [MetadataEngineModule],
  providers: [
    { provide: INDUSTRY_FILTER_PROVIDER, useClass: MdmIndustryFilterProvider },
  ],
})
export class MdmModule {}
```

### 最小使用示例

```typescript
// 物料域使用 Schema 解析 + 特征值写入
import { MetadataEngineModule, CharValuesService, CharacteristicResolutionService } from '@pane/metadata-engine';
import { Module, Injectable, Controller, Get, Post, Body, Param } from '@nestjs/common';

@Injectable()
export class ItemCharacteristicService {
  constructor(
    private readonly resolutionService: CharacteristicResolutionService,
    private readonly charValuesService: CharValuesService,
  ) {}

  /** 获取物料的特征 Schema + 当前值 */
  async getItemCharacteristics(itemId: string) {
    return this.resolutionService.resolveWithValues('ITEM', itemId);
  }

  /** 批量设置物料特征值 */
  async setItemCharacteristics(
    itemId: string,
    values: Array<{ characteristicId: string; value: string | null }>,
  ) {
    return this.charValuesService.batchSetValues('ITEM', itemId, values);
  }

  /** 清除单个特征值 */
  async clearItemCharacteristic(itemId: string, characteristicId: string) {
    return this.charValuesService.clearValue('ITEM', itemId, characteristicId);
  }
}

@Controller('items/:id/characteristics')
export class ItemCharacteristicController {
  constructor(private readonly service: ItemCharacteristicService) {}

  @Get()
  async getCharacteristics(@Param('id') id: string) {
    return this.service.getItemCharacteristics(id);
  }

  @Post()
  async setCharacteristics(
    @Param('id') id: string,
    @Body() body: { values: Array<{ characteristicId: string; value: string | null }> },
  ) {
    return this.service.setItemCharacteristics(id, body.values);
  }
}

@Module({
  imports: [MetadataEngineModule],
  providers: [ItemCharacteristicService],
  controllers: [ItemCharacteristicController],
})
export class ItemDomainModule {}
```

## API 参考

### 核心 Service

#### CharacteristicsService

特征定义 CRUD + 生命周期管理 + 平台写权限断言，注入方式：

```typescript
import { CharacteristicsService } from '@pane/metadata-engine';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `findAll` | `(params: QueryParams, user?: IndustryAwareUser) => Promise<ListResponse<Characteristic>>` | 查询特征列表 |
| `findById` | `(id: string) => Promise<Characteristic>` | 获取特征详情（含 unit / category / options） |
| `create` | `(data: object, user?: IndustryAwareUser) => Promise<Characteristic>` | 创建特征（自动生成 code） |
| `update` | `(id: string, data: object, user?: IndustryAwareUser) => Promise<Characteristic>` | 更新特征 |
| `delete` | `(id: string, user?: IndustryAwareUser) => Promise<void>` | 删除特征（含引用完整性检查） |
| `batchDelete` | `(ids: string[], user?: IndustryAwareUser) => Promise<{ success: number; failed: number }>` | 批量删除 |
| `publish` | `(id: string, user?: IndustryAwareUser) => Promise<Characteristic>` | 发布特征 |
| `archive` | `(id: string, reason?: string, user?: IndustryAwareUser) => Promise<Characteristic>` | 归档特征 |
| `revertToDraft` | `(id: string, user?: IndustryAwareUser) => Promise<Characteristic>` | 回退到草稿 |
| `simpleCreate` | `(dto: PlatformSimpleCharacteristicDto, user?: IndustryAwareUser) => Promise<Characteristic>` | 平台侧极简创建（仅 name + options，自动推导 dataType / code） |
| `getDetail` | `(id: string) => Promise<Characteristic>` | 获取聚合详情（含 options 列表） |

#### CharBindingsService

分类/类型级特征绑定 CRUD + 批量绑定 + 继承导入，注入方式：

```typescript
import { CharBindingsService } from '@pane/metadata-engine';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `list` | `(query) => Promise<{ data: CharacteristicAssignment[] }>` | 查询绑定列表（仅分类/类型级） |
| `byCharacteristic` | `(characteristicId: string) => Promise<{ data: CharacteristicAssignment[] }>` | 反查：某特征被哪些实体绑定 |
| `create` | `(input: object) => Promise<CharacteristicAssignment>` | 创建单条绑定（校验 FK + 角色合法性 + 重复检查） |
| `update` | `(id: string, input: object) => Promise<CharacteristicAssignment>` | 更新绑定属性 |
| `remove` | `(id: string) => Promise<void>` | 删除绑定（PACK 来源数据保护，不可删除） |
| `batchMulti` | `(dto: BatchMultiCharBindingInput) => Promise<{ total, created, skipped, errors }>` | N 个目标 × M 个特征批量绑定 |
| `importFromCategory` | `(dto: ImportFromCategoryInput) => Promise<{ imported, skipped }>` | 从父分类继承特征绑定 |

#### CharValuesService

实例级特征值 CRUD，注入方式：

```typescript
import { CharValuesService } from '@pane/metadata-engine';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `setValue` | `(entityType, entityId, characteristicId, value) => Promise<CharacteristicValue>` | 设置单个特征值（upsert 语义，校验 schema 合法性） |
| `batchSetValues` | `(entityType, entityId, values[]) => Promise<{ updated: number }>` | 批量设置特征值（事务内 upsert） |
| `clearValue` | `(entityType, entityId, characteristicId) => Promise<void>` | 清除特征值（软删除） |

#### CharacteristicResolutionService

Schema 动态解析（Live Inheritance 核心），注入方式：

```typescript
import { CharacteristicResolutionService } from '@pane/metadata-engine';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `resolveSchema` | `(entityType, entityId) => Promise<ResolvedSchemaItem[]>` | 解析 schema（仅结构，不含值）。沿类型层级向上收集，nearest-ancestor-wins 去重 |
| `resolveWithValues` | `(entityType, entityId) => Promise<ResolvedCharacteristic[]>` | 解析 schema + 合并实例级 values |
| `batchResolveWithValues` | `(entityType, entityIds[]) => Promise<Map<string, ResolvedCharacteristic[]>>` | 批量解析（列表视图用，同 typeId 共享 schema 解析） |

**支持的 entityType：**

| entityType | 分类层级 | 说明 |
|------------|---------|------|
| `ITEM` | ITEM_CATEGORY → itemCategory | 物料 → 物料分类 |
| `OPERATION` | OPERATION_TYPE → operationType | 工序 → 工序类型 |
| `WORK_CENTER` | WORK_CENTER_TYPE → workCenterType | 工作中心 → 工作中心类型 |
| `EQUIPMENT` | EQUIPMENT_TYPE → equipmentType | 设备 → 设备类型 |
| `BOM_LINE` | ITEM_CATEGORY → itemCategory | BOM 行 → 物料分类（间接） |
| `BOM_STEP` | OPERATION_TYPE → operationType | BOM 工步 → 工序类型（间接） |

### DTO

#### CharacteristicCreateInput / CharacteristicUpdateInput

特征定义创建/更新 DTO（class-validator 校验），字段包含 name, code, dataType, description, unitId, categoryId, sortOrder, extensions, allowedRoles, defaultRole 等。

#### PlatformSimpleCharacteristicDto

平台侧极简创建 DTO：

```typescript
interface PlatformSimpleCharacteristicDto {
  name: string;              // 特征名
  dataType?: string;         // 数据类型（不传则自动推导：有 options → ENUM，否则 STRING）
  description?: string;
  unitId?: string;
  categoryId?: string;
  sortOrder?: number;
  allowedRoles?: string[];   // 允许的角色（默认 ['FIXED', 'VARIANT']）
  options?: SimpleOptionInput[]; // 枚举选项列表
}
```

#### SimpleOptionInput

```typescript
interface SimpleOptionInput {
  label: string;
  sortOrder?: number;
}
```

#### CharBindingCreateInput

特征绑定创建 DTO，字段包含 characteristicId, entityTypeCode/targetType, instanceId/targetId, role, inputMode, isActive, isRequired, sortOrder, derivedFormula, dependsOnCodes, formulaDescription, visibilityRule。

#### BatchMultiCharBindingInput

批量绑定 DTO：

```typescript
interface BatchMultiCharBindingInput {
  instanceIds: string[];      // N 个目标 ID
  entityTypeCode: string;     // 目标类型代码（如 ItemCategory）
  characteristics: Array<{
    characteristicId: string;
    role?: string;
    inputMode?: string;
    sortOrder?: number;
  }>;
}
```

#### ImportFromCategoryInput

继承导入 DTO：

```typescript
interface ImportFromCategoryInput {
  instanceId: string;         // 当前分类/类型 ID
  entityTypeCode: string;     // 目标类型代码
}
```

#### CharValueItemInput / BatchSetCharValuesInput / ClearCharValueInput

特征值操作 DTO：

```typescript
interface CharValueItemInput {
  characteristicId: string;
  value: string | null;
}

interface BatchSetCharValuesInput {
  entityType: string;
  entityId: string;
  values: CharValueItemInput[];
}

interface ClearCharValueInput {
  entityType: string;
  entityId: string;
  characteristicId: string;
}
```

### ResolvedCharacteristic / ResolvedSchemaItem

Schema 解析结果类型：

```typescript
interface ResolvedCharacteristic {
  assignmentId: string;
  characteristicId: string;
  characteristic: {
    id: string; code: string; name: string; dataType: string;
    defaultValue: string | null; isDerived: boolean;
    formulaExpression: string | null; dependsOn: string[];
    visibilityRule: unknown; validation: unknown;
    unit: { id: string; code: string; name: string; symbol: string | null } | null;
    options: Array<{ id: string; code: string; label: string; sortOrder: number }>;
  };
  role: string;              // FIXED / VARIANT
  inputMode: string;         // REQUIRED / OPTIONAL / READ_ONLY / HIDDEN
  isRequired: boolean;
  sortOrder: number;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription: string | null;
  visibilityRuleOverride: unknown;
  overrideDefault: string | null;
  value: string | null;      // 实例级特征值
  valueId: string | null;    // CharacteristicValue 记录 ID
}

interface ResolvedSchemaItem {
  id: string;
  characteristicId: string;
  targetType: string;
  targetId: string;
  role: string;
  inputMode: string;
  isRequired: boolean;
  sortOrder: number;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription: string | null;
  visibilityRuleOverride: unknown;
  overrideDefault: string | null;
  characteristic: ResolvedCharacteristic['characteristic'];
}
```

### 内部 Hook 工厂

#### createAutoCodeBeforeCreate

创建 `beforeCreate` 自动编码钩子，当 `data.code` 为空时调用 `generateCode` 生成序列编码：

```typescript
import { createAutoCodeBeforeCreate, AutoCodeConfig } from '@pane/metadata-engine';

const hook = createAutoCodeBeforeCreate({
  entityType: 'Characteristic',  // code_sequences 表的 key
  prefix: 'CHR',                 // 编码前缀
  digits: 6,                     // 序号位数
  tableName: 'characteristics',  // 目标物理表名
});

// 在 DomainHooks.beforeCreate 中使用
const hooks: DomainHooks<Characteristic> = {
  beforeCreate: hook,
};
```

#### createRefCheckBeforeDelete

创建 `beforeDelete` 引用完整性检查钩子：

```typescript
import { createRefCheckBeforeDelete, DeleteCheck } from '@pane/metadata-engine';

const hook = createRefCheckBeforeDelete(
  '特征',  // 被删除实体名
  [
    {
      model: 'characteristicAssignment',
      field: 'characteristicId',
      entityName: '特征分配',
    },
    {
      model: 'characteristicValue',
      field: 'characteristicId',
      entityName: '特征值',
    },
  ],
  { tenantId: PLATFORM_TENANT_ID },  // 附加 where 条件
);
```

#### requireDomainConfig

强制取出已注册的 `DomainConfig`，缺失时抛错：

```typescript
import { requireDomainConfig } from '@pane/metadata-engine';

const CONFIG = requireDomainConfig('characteristic');
// CONFIG: DomainConfig（非空）
```

## 跨域契约

### INDUSTRY_FILTER_PROVIDER

平台写权限断言跨域契约，DI Token：

```typescript
import { INDUSTRY_FILTER_PROVIDER, IIndustryFilterProvider } from '@pane/metadata-engine';
```

**接口定义：**

```typescript
interface IIndustryFilterProvider {
  // 行业模型已移除，以下过滤方法均为 no-op
  resolveIndustryContext(user: IndustryAwareUser | undefined): Promise<IndustryFilterContext>;
  buildCharacteristicIndustryFilters(ctx: IndustryFilterContext): Record<string, unknown>;
  buildCharacteristicOptionIndustryFilters(ctx: IndustryFilterContext): Record<string, unknown>;
  // 唯一保留的核心能力：平台级写权限断言
  assertPlatformWriter(user: IndustryAwareUser | undefined): void;
}
```

**注入方式：** metadata-engine 内的 Service 使用 `@Inject(INDUSTRY_FILTER_PROVIDER) @Optional()` 注入；未注册时写操作不受限制。

**业务域注册：** 在 Module 中通过 `provide: INDUSTRY_FILTER_PROVIDER, useClass/useValue` 注册具体实现。

## 配置项

### DomainConfig

`CharacteristicsService` 使用 `requireDomainConfig('characteristic')` 获取域配置，要求宿主应用在启动时注册对应 `DomainConfig`：

```typescript
import { DOMAIN_REGISTRY } from '@pane/server-core';

DOMAIN_REGISTRY['characteristic'] = {
  tableName: 'characteristic',
  displayName: '特征',
  primaryKey: 'id',
  statusField: 'publishStatus',
  tenantIdField: 'tenantId',
  // ...其他字段
};
```

### 特征绑定 targetType 限制

`CharBindingsService` 仅支持以下 4 种分类/类型级 targetType：

| targetType | 对应 entityTypeCode | 说明 |
|------------|---------------------|------|
| `ITEM_CATEGORY` | ItemCategory | 物料分类 |
| `OPERATION_TYPE` | OperationType | 工序类型 |
| `WORK_CENTER_TYPE` | WorkCenterType | 工作中心类型 |
| `EQUIPMENT_TYPE` | EquipmentType | 设备类型 |

实例级特征值操作请使用 `CharValuesService`，不走绑定端点。

### PLATFORM_TENANT_ID

所有特征定义、绑定、选项使用 `PLATFORM_TENANT_ID`（从 `@pane/server-core` 导入），确保平台级数据与租户级数据隔离。

## 常见问题

### Q1：resolveSchema 和 resolveWithValues 的区别是什么？

`resolveSchema` 只返回特征结构（Schema），不含实例级值——适合渲染表单结构。`resolveWithValues` 合并 Schema + Value——适合编辑页面展示当前填写值。

### Q2：nearest-ancestor-wins 去重规则如何理解？

沿类型层级从叶节点到根节点收集特征绑定，如果同一 characteristicId 在多个层级出现，距离叶节点最近的（层级最低的）优先。例如：物料分类「电子元器件」绑定了「电压」特征，其父分类「元器件」也绑定了「电压」但配置不同，子分类的定义会覆盖父分类。

### Q3：batchResolveWithValues 的性能优化策略是什么？

1. **同 typeId 共享 Schema 解析**：多个实体指向同一分类时，只做一次 Schema 解析
2. **物化路径批量查询**：itemCategory 表拥有 path 字段，一次 findMany 拿到所有节点，从 path 拆出祖先 ID，避免逐级 findFirst N+1
3. **批量预加载 Values**：一次性查询所有实体的 CharacteristicValue，避免逐个查询

### Q4：PACK 来源的特征绑定为什么不能删除？

平台预置数据（`data_origin === 'PACK'`）的特征绑定不可删除，只允许设置 `isActive = false`。这是为了保护行业标准特征不被误删，确保数据完整性。

### Q5：simpleCreate 和普通 create 有什么区别？

`simpleCreate` 是平台侧极简创建接口：运营人员只需提供 name + options（可选），后端自动推导 dataType（有 options → ENUM，否则 STRING）、生成 code、设置默认 allowedRoles。普通 `create` 需要提供完整的字段。

### Q6：CharBindingsService 的 batchMulti 事务行为是什么？

`batchMulti` 在 `$transaction` 内逐个处理绑定，遇到重复绑定会跳过（返回 skipped），遇到校验失败会记录错误但不中断事务。最终返回 `{ total, created, skipped, errors }` 统计。

### Q7：特征值的 setValue 是 upsert 语义吗？

是的。如果该特征已有值记录（同 characteristicId + entityType + entityId），则更新 value 字段；否则新建一条 CharacteristicValue 记录。写入前会校验 characteristicId 是否在实体的 Schema 中存在。