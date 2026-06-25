# @pane/lifecycle-engine

> 声明式状态机 SDK，提供生命周期定义注册、状态转换执行、Gate 闸控与审批工作流跨域契约。

## 概述

`@pane/lifecycle-engine` 是平台核心层包，负责管理所有业务实体的状态流转。它采用声明式状态机（Declarative State Machine）架构：各业务域只需声明 `LifecycleDefinition`（生命周期定义）并注册到 `LifecycleRegistry`，即可获得完整的状态转换能力——包括操作人直接执行、审批流程触发、条件判断、超时自动推进等 6 种 Gate（闸口）类型。

核心设计原则：
- **声明式优先**：业务域通过 `@LifecycleDefinition` 装饰器或 `LifecycleModule.forFeature()` 注册定义，无需手写状态机逻辑
- **统一执行链路**：所有状态转换都经过 Gate 执行框架，确保审计日志与事件通知的一致性
- **跨域审批契约**：通过 `WORKFLOW_PROVIDER` Symbol Token 向其他域暴露审批能力，审批回调由 `LifecycleWorkflowListener` 自动监听推进

## 架构

```
┌─────────────────────────────────────────────────────────┐
│                   LifecycleModule                        │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐ │
│  │ LifecycleReg │  │ LifecycleSvc │  │ GateExecBundl │ │
│  │  (注册中心)  │  │ (执行入口)   │  │  (闸口集合)   │ │
│  └──────────────┘  └──────────────┘  └───────────────┘ │
│         │                  │                │            │
│         │                  │      ┌─────────┴──────────┐│
│         │                  │      │ 6 种 Gate Executor ││
│         │                  │      │ OPER / APPROVAL /  ││
│         │                  │      │ AUTO / SYSTEM /    ││
│         │                  │      │ TIMEOUT / COND     ││
│         │                  │      └────────────────────┘│
│         │                  │                            │
│  ┌──────────────────┐  ┌──┴────────────────────────┐   │
│  │ LifecycleExplor │  │ LifecycleWorkflowListener   │   │
│  │ (自动发现)      │  │ (审批回调 → completeGate)  │   │
│  └──────────────────┘  └───────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │              ApprovalModule (审批子系统)          │   │
│  │  DefinitionsModule / EngineModule / TasksModule  │   │
│  │  HistoriesModule / WorkflowDataProvider          │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────┐                                  │
│  │ LifecycleControl │  ← REST 端点入口                │
│  └──────────────────┘                                  │
└─────────────────────────────────────────────────────────┘
```

**数据流向：**

1. 业务域声明 `LifecycleDefinition` → 注册到 `LifecycleRegistry`
2. 前端发起 `POST /lifecycle/transition` → `LifecycleController` → `LifecycleService.transition()`
3. `transition()` 按 trigger + currentStatus 查找匹配转换 → 执行对应 `GateExecutor`
4. Gate 结果为 `PASSED` → 直接更新实体状态 + 写审计日志 + emit 事件
5. Gate 结果为 `PENDING`（审批）→ 不更新状态，返回 flowInstanceId，等待异步回调
6. 审批完成后 `WORKFLOW_EVENTS` → `LifecycleWorkflowListener` → `completeGate()` → 推进 AUTO transition

## 快速接入

### 安装与配置

```typescript
// 1. 在宿主应用 AppModule 中导入 LifecycleModule
import { LifecycleModule } from '@pane/lifecycle-engine';

@Module({
  imports: [
    LifecycleModule,  // 包含 ApprovalModule + 6 种 GateExecutor
    // 其他平台模块...
  ],
})
export class AppModule {}
```

### 注册生命周期定义（三种方式）

#### 方式一：@LifecycleDefinition 装饰器（推荐）

```typescript
import { LifecycleDefinition, LifecycleDefinitionProvider } from '@pane/lifecycle-engine';
import type { LifecycleDefinition as LifecycleDefinitionShape } from '@pane-mdg/shared';
import { Injectable } from '@nestjs/common';

// 声明物料生命周期
const itemLifecycle: LifecycleDefinitionShape = {
  entityType: 'ITEM',
  statusField: 'publishStatus',
  initialState: 'DRAFT',
  transitions: [
    { trigger: 'SUBMIT', label: '提交', from: 'DRAFT', to: 'PENDING_APPROVAL', gate: { type: 'APPROVAL' } },
    { trigger: 'APPROVED', label: '审批通过', from: 'PENDING_APPROVAL', to: 'PUBLISHED', gate: { type: 'AUTO' } },
    { trigger: 'REJECTED', label: '审批驳回', from: 'PENDING_APPROVAL', to: 'DRAFT', gate: { type: 'AUTO' } },
    { trigger: 'ARCHIVE', label: '归档', from: 'PUBLISHED', to: 'ARCHIVED', gate: { type: 'OPERATOR' } },
  ],
};

@LifecycleDefinition('ITEM')
@Injectable()
export class ItemLifecycleProvider implements LifecycleDefinitionProvider {
  getLifecycleDefinitions(): readonly LifecycleDefinitionShape[] {
    return [itemLifecycle];
  }
}

// 在域 Module 的 providers 中声明即可，LifecycleExplorer 自动发现并注册
@Module({
  providers: [ItemLifecycleProvider],
})
export class ItemModule {}
```

#### 方式二：LifecycleModule.forFeature()

```typescript
import { LifecycleModule, createLifecycleFeatureRegistrar } from '@pane/lifecycle-engine';
import type { LifecycleDefinition } from '@pane-mdg/shared';

const bomLifecycle: LifecycleDefinition = {
  entityType: 'BOM',
  statusField: 'publishStatus',
  initialState: 'DRAFT',
  transitions: [...],
};

@Module({
  imports: [
    LifecycleModule.forFeature([bomLifecycle]),  // 内部生成匿名 Registrar，OnModuleInit 自动注册
  ],
})
export class BomModule {}
```

#### 方式三：手写 Registrar（向后兼容）

```typescript
import { LifecycleRegistry } from '@pane/lifecycle-engine';
import { Injectable, OnModuleInit } from '@nestjs/common';

@Injectable()
export class CustomLifecycleRegistrar implements OnModuleInit {
  constructor(private readonly registry: LifecycleRegistry) {}

  onModuleInit(): void {
    this.registry.register(myLifecycleDefinition);
  }
}
```

### 最小使用示例

```typescript
// 物料域完整接入示例
import { LifecycleModule, LifecycleDefinition, LifecycleDefinitionProvider } from '@pane/lifecycle-engine';
import type { LifecycleDefinition as LD } from '@pane-mdg/shared';
import { Module, Controller, Get, Post, Body, Injectable } from '@nestjs/common';
import { LifecycleService, LifecycleRegistry } from '@pane/lifecycle-engine';
import { CurrentUser } from '@pane/server-core';

const ITEM_LIFECYCLE: LD = {
  entityType: 'ITEM',
  statusField: 'publishStatus',
  initialState: 'DRAFT',
  transitions: [
    { trigger: 'SUBMIT', label: '提交审批', from: 'DRAFT', to: 'PENDING_APPROVAL', gate: { type: 'APPROVAL' } },
    { trigger: 'APPROVED', label: '审批通过', from: 'PENDING_APPROVAL', to: 'PUBLISHED', gate: { type: 'AUTO' } },
    { trigger: 'REJECTED', label: '审批驳回', from: 'PENDING_APPROVAL', to: 'DRAFT', gate: { type: 'AUTO' } },
    { trigger: 'DEPRECATE', label: '停用', from: 'PUBLISHED', to: 'DEPRECATED', gate: { type: 'OPERATOR' } },
  ],
};

@LifecycleDefinition('ITEM')
@Injectable()
export class ItemLifecycleProvider implements LifecycleDefinitionProvider {
  getLifecycleDefinitions(): readonly LD[] {
    return [ITEM_LIFECYCLE];
  }
}

@Controller('items')
export class ItemController {
  constructor(
    private readonly lifecycleService: LifecycleService,
    private readonly registry: LifecycleRegistry,
  ) {}

  @Get(':id/transitions')
  async getAvailableTransitions(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    const definition = this.registry.get('ITEM')!;
    const currentStatus = await this.lifecycleService.getEntityStatus(definition, id);
    return this.lifecycleService.getAvailableTransitions({
      definition, entityId: id, currentStatus, operatorId: user.id,
    });
  }

  @Post(':id/transition')
  async executeTransition(
    @Param('id') id: string,
    @Body() body: { trigger: string; variables?: Record<string, unknown> },
    @CurrentUser() user: { id: string },
  ) {
    const definition = this.registry.get('ITEM')!;
    return this.lifecycleService.transition({
      definition, entityId: id, trigger: body.trigger,
      operatorId: user.id, variables: body.variables,
    });
  }
}

@Module({
  imports: [LifecycleModule],
  providers: [ItemLifecycleProvider],
  controllers: [ItemController],
})
export class ItemDomainModule {}
```

## API 参考

### 核心 Service

#### LifecycleService

状态机统一执行入口，注入方式：

```typescript
import { LifecycleService } from '@pane/lifecycle-engine';
// 在 Module 中导入 LifecycleModule 后即可注入
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `transition` | `(input: TransitionInput) => Promise<TransitionResult>` | 唯一状态转换入口。按 trigger + currentStatus 查找转换，执行 Gate，更新状态并写审计日志 |
| `getAvailableTransitions` | `(input: QueryTransitionsInput) => Promise<AvailableTransition[]>` | 查询实体当前可执行的操作列表，供前端按钮渲染。AUTO 转换不暴露 |
| `completeGate` | `(input: GateCompletionInput) => Promise<TransitionResult>` | 异步门控完成回调（审批通过/驳回后触发），查找对应 AUTO transition 推进状态 |
| `getEntityStatus` | `(definition: LifecycleDefinition, entityId: string) => Promise<string>` | 读取实体当前状态字段值（公开方法，供 Controller/Listener 预读） |

#### TransitionInput

```typescript
interface TransitionInput {
  definition: LifecycleDefinition;  // 生命周期定义（caller 注入）
  entityId: string;                  // 实体主键
  trigger: string;                   // 触发标识（SUBMIT / APPROVE / SHIP ...）
  operatorId: string;                // 操作人 ID
  tenantId?: string;                 // 租户 ID，不传则从 TenantContextService 获取
  variables?: Record<string, unknown>; // 业务变量（供 condition / flowCode 透传）
}
```

#### TransitionResult

```typescript
interface TransitionResult {
  success: boolean;
  fromStatus: string;
  toStatus: string;
  pending?: boolean;        // APPROVAL 等异步门控时为 true
  flowInstanceId?: string;  // 审批流程实例 ID（pending 时返回）
  eventId: string;          // 审计日志事件 ID
}
```

#### AvailableTransition

```typescript
interface AvailableTransition {
  trigger: string;              // 触发标识
  label: string;                // 显示标签
  toStatus: string;             // 目标状态
  gateType: string;             // 闸口类型（OPERATOR / APPROVAL ...）
  requiresApproval: boolean;    // 是否需要审批
}
```

#### GateCompletionInput

```typescript
interface GateCompletionInput {
  entityType: string;                    // 实体类型（如 ITEM）
  entityId: string;                      // 实体 ID
  tenantId: string;                      // 租户 ID
  gateResult: 'APPROVED' | 'REJECTED';   // 审批结果
  operatorId: string;                    // 操作人 ID
  comment?: string;                      // 审批意见
}
```

#### LifecycleRegistry

全局定义注册表，注入方式：

```typescript
import { LifecycleRegistry } from '@pane/lifecycle-engine';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `register` | `(def: LifecycleDefinition) => void` | 注册一个生命周期定义 |
| `get` | `(entityType: string) => LifecycleDefinition \| undefined` | 按 entityType 获取定义 |
| `getAll` | `() => LifecycleDefinition[]` | 返回所有已注册定义 |
| `has` | `(entityType: string) => boolean` | 判断 entityType 是否已注册 |

### 装饰器

#### @LifecycleDefinition(entityType?: string)

标记一个 NestJS Provider 为生命周期定义提供者，由 `LifecycleExplorer` 在 `OnModuleInit` 阶段自动发现并注册到 `LifecycleRegistry`。

```typescript
import { LifecycleDefinition, LifecycleDefinitionProvider } from '@pane/lifecycle-engine';

@LifecycleDefinition('ITEM')    // entityType 参数可选，仅用于诊断日志
@Injectable()
export class ItemLifecycleProvider implements LifecycleDefinitionProvider {
  getLifecycleDefinitions(): readonly LifecycleDefinition[] {
    return [itemLifecycle];
  }
}
```

**使用约束：**
1. 被装饰的类必须同时使用 `@Injectable()`
2. 必须实现 `LifecycleDefinitionProvider` 接口（提供 `getLifecycleDefinitions()` 方法）
3. Provider 须被加入某个 Module 的 `providers` 列表

### Gate 执行框架（Gate Executor）

6 种闸口类型及其行为：

| Gate 类型 | Executor | 行为 | 适用场景 |
|-----------|----------|------|----------|
| `OPERATOR` | `OperatorGateExecutor` | 直接 PASSED | 操作人有权限即通过（权限校验由 Controller 层兜底） |
| `APPROVAL` | `ApprovalGateExecutor` | 调用 `WORKFLOW_PROVIDER.startApproval()` → 返回 PENDING | 需要审批流程 |
| `AUTO` | `AutoGateExecutor` | 直接 PASSED | 审批回调（APPROVED / REJECTED）触发的后置状态变更 |
| `SYSTEM` | `SystemGateExecutor` | Phase 0 占位：PASSED | 等待外部系统事件（如支付回调） |
| `TIMEOUT` | `TimeoutGateExecutor` | Phase 0 占位：PASSED | 到达时间阈值自动触发 |
| `CONDITION` | `ConditionGateExecutor` | Phase 0 占位：PASSED | 基于 variables 执行条件表达式 |

**Gate 执行上下文：**

```typescript
interface GateContext {
  definition: LifecycleDefinition;  // 生命周期定义
  entityId: string;                  // 实体 ID
  tenantId: string;                  // 租户 ID
  operatorId: string;                // 操作人 ID
  gate: GateDefinition;              // 转换的 Gate 配置
  variables?: Record<string, unknown>; // 业务变量
}

interface GateResult {
  status: 'PASSED' | 'PENDING';     // PASSED = 直接通过；PENDING = 等待异步完成
  flowInstanceId?: string;           // PENDING 时返回审批流程实例 ID
}
```

**Approval Gate flowCode 优先级：**

`variables.flowCode` > `gate.config.flowCode` > `definition.entityType.toLowerCase()`

### REST 接口（LifecycleController）

| 端点 | 方法 | 说明 |
|------|------|------|
| `/lifecycle/definitions` | GET | 获取所有已注册的生命周期定义 |
| `/lifecycle/definitions/:entityType` | GET | 按 entityType 获取单个定义 |
| `/lifecycle/transitions?entityType=&entityId=` | GET | 查询当前可执行操作列表 |
| `/lifecycle/transition` | POST | 执行状态转换 |
| `/lifecycle/history?entityType=&entityId=` | GET | 查询状态变更历史（Phase 0 占位，返回空数组） |

**执行转换请求体（ExecuteTransitionDto）：**

```typescript
interface ExecuteTransitionDto {
  entityType: string;                        // 实体类型（如 ITEM / BOM）
  entityId: string;                          // 实体 ID
  trigger: string;                           // 触发标识
  variables?: Record<string, unknown>;       // 业务变量
}
```

### LifecycleExplorer

自动扫描所有被 `@LifecycleDefinition` 装饰的 Provider，调用其 `getLifecycleDefinitions()` 并注册到 `LifecycleRegistry`。在所有 Module 实例化完成后（`OnModuleInit`）统一执行。

**与现有机制的关系：**
- 与 `LifecycleModule.forFeature()` 并存（forFeature 内部生成的匿名 Registrar 走自己的 OnModuleInit 钩子）
- 与手写 Registrar 并存（手写类的 OnModuleInit 自行调 `register()`）
- 三种机制最终都写入同一个 `LifecycleRegistry`，重复注册同 entityType 会被 Map.set 覆盖

### LifecycleWorkflowListener

统一的 Workflow 事件监听器，替代各域独立的 Listener。监听 `WORKFLOW_EVENTS` 审批完成事件，通过 `LifecycleRegistry.has()` 判定 businessType 是否归 Lifecycle SDK 管理，命中则调用 `LifecycleService.completeGate()` 推进状态机。

```typescript
// 内部自动监听，无需手动配置
@OnEvent(WORKFLOW_EVENTS.APPROVAL_COMPLETED) → completeGate({ gateResult: 'APPROVED' })
@OnEvent(WORKFLOW_EVENTS.APPROVAL_REJECTED) → completeGate({ gateResult: 'REJECTED' })
```

容错策略：监听器异常不阻塞 workflow 主流程，仅记录 error 日志。

## 跨域契约

### WORKFLOW_PROVIDER

审批工作流跨域契约，DI Token：

```typescript
import { WORKFLOW_PROVIDER, WorkflowProvider } from '@pane/lifecycle-engine';
```

**接口定义：**

```typescript
interface WorkflowProvider {
  startApproval(tenantId: string, params: StartApprovalParams): Promise<StartApprovalResult>;
  getApprovalStatus(tenantId: string, businessType: string, businessId: string): Promise<ApprovalStatusResult>;
}
```

**StartApprovalParams：**

```typescript
interface StartApprovalParams {
  flowCode: string;              // 流程编码（定位流程模板）
  businessType: string;          // 业务类型（ITEM / BOM / ORDER ...）
  businessId: string;            // 业务单据 ID
  initiatorId: string;           // 发起人 ID
  variables: Record<string, unknown>; // 业务变量（条件路由用）
}
```

**ApprovalStatusResult：**

```typescript
interface ApprovalStatusResult {
  instanceId: string;                  // 流程实例 ID
  status: string;                      // RUNNING / COMPLETED / REJECTED / CANCELLED
  currentNodeCode: string | null;      // 当前节点编码
  currentNodeName: string | null;      // 当前节点名称
}
```

**默认实现：** `WorkflowDataProvider`（位于 `ApprovalModule` 内），委托 `EngineService.startProcess()` 发起审批，直接读 `FlowInstance` 查询状态。

**业务域使用示例：**

```typescript
// lifecycle-engine 内部已提供默认实现，外部域只需注入
import { WORKFLOW_PROVIDER, WorkflowProvider } from '@pane/lifecycle-engine';
import { Inject, Injectable } from '@nestjs/common';

@Injectable()
export class SomeDomainService {
  constructor(@Inject(WORKFLOW_PROVIDER) private readonly workflow: WorkflowProvider) {}

  async submitForApproval(tenantId: string, entityId: string, userId: string) {
    const result = await this.workflow.startApproval(tenantId, {
      flowCode: 'item_publish',
      businessType: 'ITEM',
      businessId: entityId,
      initiatorId: userId,
      variables: {},
    });
    return result.instanceId;
  }
}
```

### WORKFLOW_EVENTS

工作流事件常量，供业务域监听审批生命周期变更：

```typescript
import { WORKFLOW_EVENTS, WorkflowEventPayload } from '@pane/lifecycle-engine';

const WORKFLOW_EVENTS = {
  APPROVAL_STARTED: 'workflow.approval.started',
  APPROVAL_STEP_COMPLETED: 'workflow.approval.step-completed',
  APPROVAL_COMPLETED: 'workflow.approval.completed',
  APPROVAL_REJECTED: 'workflow.approval.rejected',
} as const;
```

**WorkflowEventPayload：**

```typescript
interface WorkflowEventPayload {
  tenantId: string;
  instanceId: string;
  flowCode: string;
  businessType: string;
  businessId: string;
  action: string;
  operatorId: string;
  nodeCode?: string;
  comment?: string;
}
```

### LIFECYCLE_EVENTS

生命周期引擎自身事件常量：

```typescript
const LIFECYCLE_EVENTS = {
  TRANSITION_COMPLETED: 'lifecycle.transition.completed',
  TRANSITION_PENDING: 'lifecycle.transition.pending',
} as const;
```

**LifecycleTransitionPayload：**

```typescript
interface LifecycleTransitionPayload {
  tenantId: string;
  entityType: string;
  entityId: string;
  trigger: string;
  fromStatus: string;
  toStatus: string;
  operatorId: string;
}
```

### LIFECYCLE_DEFINITION_METADATA

装饰器 metadata key，值为 `LifecycleDefinitionMetadata`：

```typescript
const LIFECYCLE_DEFINITION_METADATA = 'lifecycle:definition-provider';

interface LifecycleDefinitionMetadata {
  entityType: string | null;  // 装饰器参数，仅用于诊断
}
```

## 配置项

### 审计日志表

LifecycleService 在每次状态转换时写一条 `LifecycleEvent` 记录到 Prisma 数据库，要求 schema 中包含以下字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | String (ULID) | 事件 ID |
| `tenantId` | String | 租户 ID |
| `entityType` | String | 实体类型 |
| `entityId` | String | 实体 ID |
| `trigger` | String | 触发标识 |
| `fromStatus` | String | 原状态 |
| `toStatus` | String | 目标状态 |
| `gate` | String | Gate 类型 |
| `operatorId` | String | 操作人 ID |
| `comment` | String? | 备注 |
| `variables` | Json? | 业务变量 |

### entityType → Prisma Model 映射

LifecycleService 通过 `resolveModelName()` 将 entityType 映射为 Prisma model 名（camelCase）：

| entityType | Prisma Model | 说明 |
|------------|-------------|------|
| `ITEM` | `item` | 物料 |
| `SALES_ORDER` | `salesOrder` | 销售订单 |
| `OA_APPLICATION` | `oaApplication` | OA 申请 |

映射规则：`entityType.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase())`

### ApprovalModule 依赖

ApprovalModule 导入 4 个子模块：
- `DefinitionsModule`：流程定义 CRUD（含发布/克隆）
- `EngineModule`：状态机引擎（纯服务，无 HTTP）
- `TasksModule`：审批待办
- `HistoriesModule`：审批历史

## 常见问题

### Q1：三种注册方式（@LifecycleDefinition / forFeature / 手写 Registrar）如何选择？

**推荐 `@LifecycleDefinition` 装饰器**——声明式、自动发现、无需手写 Registrar 类。`forFeature()` 适合快速注册 1-2 个简单定义的场景。手写 Registrar 仅用于向后兼容旧代码。

### Q2：审批完成后状态机如何自动推进？

审批流程发出 `WORKFLOW_EVENTS.APPROVAL_COMPLETED / APPROVAL_REJECTED` 事件，`LifecycleWorkflowListener` 监听后调用 `LifecycleService.completeGate()`。`completeGate` 会查找 entityType 对应定义中 trigger 为 `APPROVED` / `REJECTED` 的 AUTO transition，自动更新实体状态。

### Q3：APPROVAL Gate 的 flowCode 如何确定？

优先级：`variables.flowCode`（调用方显式传入） > `gate.config.flowCode`（定义中配置） > `entityType.toLowerCase()`（默认值）。大多数场景使用默认值即可。

### Q4：SYSTEM / TIMEOUT / CONDITION Gate 为什么都是 PASSED？

这三个 Gate 类型目前处于 Phase 0 占位实现，直接返回 PASSED。后续完整实现时：
- `SYSTEM` → 注册回调监听，返回 PENDING；外部事件到达后调用 `completeGate`
- `TIMEOUT` → 注册延时任务（BullMQ delayed job），返回 PENDING
- `CONDITION` → 集成 json-logic / ExpressionEvaluator 解析条件表达式

### Q5：entityType 与 Prisma Model 名不一致时会怎样？

`LifecycleService.resolveModelName()` 按 SNAKE_CASE → camelCase 规则自动映射。如果映射后的 model 名在 Prisma schema 中不存在，会抛出 `BadRequestException: 无法解析实体模型`。

### Q6：如何自定义 Approval Gate 的审批流程变量？

在调用 `transition()` 时通过 `variables` 参数传入业务变量，ApprovalGateExecutor 会将其透传给 `WorkflowProvider.startApproval()` 的 `params.variables`。这些变量可用于审批流程的条件路由（如金额阈值判断走不同审批节点）。

### Q7：LifecycleEvent 审计日志的 variables 字段为什么有时是 JsonNull？

当 `transition()` 的 `variables` 参数为空时，Prisma 写入 `Prisma.JsonNull`（区分 JSON null 与 SQL NULL）。如果需要查询审计日志并过滤 variables，请注意 Prisma 的 JsonNull 比较语义。