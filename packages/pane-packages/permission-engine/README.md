# Permission Engine 集成指南

> 本文档面向需要接入 `@pane/permission-engine` 的子系统开发者，介绍权限引擎的架构、接入步骤和 API 参考。

## 目录

- [1. 概述](#1-概述)
- [2. 架构总览](#2-架构总览)
- [3. 权限控制的 4 个层级](#3-权限控制的-4-个层级)
- [4. 接入步骤](#4-接入步骤)
  - [4.1 添加依赖](#41-添加依赖)
  - [4.2 编写系统权限配置](#42-编写系统权限配置)
  - [4.3 编写自定义数据过滤方法](#43-编写自定义数据过滤方法)
  - [4.4 注册 PermissionEngineModule](#44-注册-permissionenginemodule)
  - [4.5 在 Controller 中使用装饰器](#45-在-controller-中使用装饰器)
  - [4.6 在 Service 中应用数据过滤](#46-在-service-中应用数据过滤)
  - [4.7 登录时构建 JWT 权限数据](#47-登录时构建-jwt-权限数据)
- [5. API 参考](#5-api-参考)
  - [5.1 装饰器](#51-装饰器)
  - [5.2 服务](#52-服务)
  - [5.3 数据过滤](#53-数据过滤)
  - [5.4 工具函数](#54-工具函数)
- [6. 数据过滤方法机制详解](#6-数据过滤方法机制详解)
- [7. JWT 权限数据结构](#7-jwt-权限数据结构)
- [8. 内置过滤器](#8-内置过滤器)
- [9. 完整示例：OA 系统接入](#9-完整示例oa-系统接入)
- [10. 常见问题](#10-常见问题)

---

## 1. 概述

`@pane/permission-engine` 是一个共享的菜单级权限控制引擎，为 monorepo 中的各个子系统提供统一的 4 层权限控制能力：

| 层级 | 控制粒度 | 实现方式 |
|------|---------|---------|
| 菜单访问 | 用户能否看到/访问某个菜单页面 | `MenuAccessGuard` + `@RequireMenu` |
| 操作权限 | 用户在某菜单下能执行哪些操作（增删改查等） | `OperationGuard` + `@RequireOperation` |
| 数据过滤（行级） | 用户能看到哪些数据行 | `DataFilterService` + `@ApplyDataFilter` |
| 列过滤 | 用户能看到数据的哪些字段 | `ColumnFilterInterceptor` + `@ApplyColumnFilter` |

**核心设计原则**：子系统只需提供**配置**（声明有哪些菜单、操作、过滤方法、列）和**实现**（编写自定义数据过滤方法），权限引擎自动处理所有权限校验和过滤逻辑。

---

## 2. 架构总览

```
┌────────────────────────────────────────────────────────────┐
│                  @pane/permission-engine                    │
│                                                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │   Guards      │  │  Interceptor │  │    Services       │ │
│  │ MenuAccess    │  │  ColumnFilter│  │ DataFilter        │ │
│  │ Operation     │  │              │  │ PermissionResolver│ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────────┘ │
│         │                  │                  │             │
│  ┌──────┴──────────────────┴──────────────────┴───────────┐│
│  │              Decorators (声明式标注)                     ││
│  │  @RequireMenu  @RequireOperation                        ││
│  │  @ApplyDataFilter  @ApplyColumnFilter                   ││
│  └────────────────────────────────────────────────────────┘│
│                                                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │  Filters      │  │   Utils      │  │    Config         │ │
│  │ BaseDataFilter│  │ buildUserPerm│  │ defineSystemConfig│ │
│  │ Registry      │  │ mergePerms   │  │                   │ │
│  │ AllData       │  │              │  │                   │ │
│  │ OwnDataOnly   │  │              │  │                   │ │
│  └──────────────┘  └──────────────┘  └──────────────────┘ │
└────────────────────────────────────────────────────────────┘
        ▲                ▲                    ▲
        │                │                    │
   IAM 系统          OA 系统             CRM 系统
   (已接入)          (待接入)            (待接入)
```

每个子系统通过 `PermissionEngineModule.forRoot()` 注册自己的配置，引擎全局生效。

---

## 3. 权限控制的 4 个层级

### 层级 1：菜单访问控制

用户的 JWT 中携带 `menuPerms` 字段，key 为 `"systemCode:menuCode"`。如果该 key 不存在，说明用户无权访问该菜单。

```
JWT.menuPerms = {
  "iam:users": { ops: ["view","create"], df: "all_data", cols: "*" },
  "iam:roles": { ops: ["view"], df: "all_data", cols: ["code","name"] }
}
```

### 层级 2：操作权限

在菜单可访问的前提下，进一步检查 `ops` 数组中是否包含所需操作码。

### 层级 3：数据过滤（行级）

通过**数据过滤方法**实现。每个过滤方法是一个实现了 `buildWhereClause()` 的类，返回 Prisma WHERE 片段。权限设置时选择过滤方法的名称（code），运行时由引擎查找并执行对应方法。

### 层级 4：列过滤

`cols` 为 `"*"` 表示可见所有列，否则为允许可见的列代码数组。`ColumnFilterInterceptor` 自动从响应中剥离未授权的列（系统字段如 `id`、`tenantId`、`createdAt` 等始终保留）。

---

## 4. 接入步骤

### 4.1 添加依赖

在子系统的 `package.json` 中添加：

```json
{
  "dependencies": {
    "@pane/permission-engine": "workspace:*",
    "@pane/shared": "workspace:*"
  }
}
```

然后运行：

```bash
pnpm install
```

### 4.2 编写系统权限配置

在子系统的 `src/config/` 目录下创建配置文件，使用 `defineSystemConfig()` 进行校验：

```typescript
// src/config/oa.system-config.ts
import { defineSystemConfig } from '@pane/permission-engine';

export const oaSystemConfig = defineSystemConfig({
  code: 'oa',           // 系统唯一编码
  name: 'OA 办公系统',   // 系统显示名称
  version: '1.0.0',
  menus: [
    {
      code: 'leave_requests',
      name: '请假审批',
      path: '/leave-requests',
      icon: 'CalendarOutlined',
      sortOrder: 1,
      // 该菜单支持的操作
      operations: [
        { code: 'view', name: '查看' },
        { code: 'create', name: '发起请假' },
        { code: 'approve', name: '审批' },
        { code: 'export', name: '导出' },
      ],
      // 该菜单可选的数据过滤方法
      dataFilters: [
        { code: 'all_data', name: '全部数据', scope: 100 },
        { code: 'own_dept', name: '本部门数据', scope: 50 },
        { code: 'own_data_only', name: '仅本人数据', scope: 10 },
      ],
      // 该菜单涉及的数据列
      columns: [
        { code: 'applicant', name: '申请人' },
        { code: 'type', name: '请假类型' },
        { code: 'startDate', name: '开始日期' },
        { code: 'endDate', name: '结束日期' },
        { code: 'reason', name: '请假原因', sensitive: true },
        { code: 'status', name: '审批状态' },
        { code: 'approver', name: '审批人' },
      ],
    },
    {
      code: 'attendance',
      name: '考勤管理',
      path: '/attendance',
      icon: 'ClockCircleOutlined',
      sortOrder: 2,
      operations: [
        { code: 'view', name: '查看' },
        { code: 'export', name: '导出' },
      ],
      dataFilters: [
        { code: 'all_data', name: '全部数据', scope: 100 },
        { code: 'own_dept', name: '本部门数据', scope: 50 },
        { code: 'own_data_only', name: '仅本人数据', scope: 10 },
      ],
      columns: [
        { code: 'employee', name: '员工' },
        { code: 'date', name: '日期' },
        { code: 'checkIn', name: '签到时间' },
        { code: 'checkOut', name: '签退时间' },
        { code: 'status', name: '状态' },
      ],
    },
  ],
});
```

**配置校验规则**：`defineSystemConfig()` 会在启动时自动校验：
- 菜单 code 不重复
- 每个菜单内操作 code 不重复
- 每个菜单内数据过滤器 code 不重复
- 每个菜单内列 code 不重复

**`scope` 字段说明**：数值越大表示数据范围越广。当用户同时拥有多个角色时，取 scope 最大的过滤方法（即"就宽"原则）。

### 4.3 编写自定义数据过滤方法

数据过滤的核心机制是**编写过滤方法（类似函数）**，在权限设置时选择该方法的名称（code），运行时由引擎查找并执行该方法内部的过滤逻辑。

每个过滤方法是一个继承 `BaseDataFilter` 的类：

```typescript
// src/filters/own-dept.filter.ts
import { Injectable } from '@nestjs/common';
import { BaseDataFilter, DataFilterContext } from '@pane/permission-engine';
import { PrismaService } from '@pane/server-core';

@Injectable()
export class OwnDeptFilter extends BaseDataFilter {
  // code 必须与配置中 dataFilters 的 code 对应
  readonly code = 'own_dept';
  readonly name = '本部门数据';

  constructor(private prisma: PrismaService) {
    super();
  }

  /**
   * 实现数据过滤逻辑：返回 Prisma WHERE 条件片段。
   * 该条件会被合并到业务查询的 where 中。
   */
  buildWhereClause(ctx: DataFilterContext): Record<string, unknown> {
    // 示例：根据用户 ID 查找其所在部门，返回部门过滤条件
    // 实际实现根据业务需求编写
    return {
      department: {
        members: {
          some: { userId: ctx.userId },
        },
      },
    };
  }
}
```

**`DataFilterContext` 包含的信息**：

```typescript
interface DataFilterContext {
  userId: string;      // 当前用户 ID
  tenantId: string;    // 当前租户 ID
  roles: string[];     // 用户角色列表
  systemCode: string;  // 当前系统编码
  menuCode: string;    // 当前菜单编码
}
```

**内置过滤器**（无需手动编写，引擎自动注册）：
- `all_data` — 不做任何过滤，返回 `{}`
- `own_data_only` — 返回 `{ createdBy: ctx.userId }`

如果你的菜单只需要这两个内置过滤器，无需编写自定义 filter 类。

### 4.4 注册 PermissionEngineModule

在子系统的 `AppModule` 中注册：

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule, JwtAuthGuard } from '@pane/server-core';
import { PermissionEngineModule, MenuAccessGuard, OperationGuard } from '@pane/permission-engine';
import { oaSystemConfig } from './config/oa.system-config';
import { OwnDeptFilter } from './filters/own-dept.filter';

@Module({
  imports: [
    PrismaModule,
    PermissionEngineModule.forRoot({
      systemConfigs: [oaSystemConfig],
      customFilters: [OwnDeptFilter],  // 注册自定义过滤方法
    }),
    // ... 其他业务模块
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // 可选：全局启用菜单访问和操作权限守卫
    { provide: APP_GUARD, useClass: MenuAccessGuard },
    { provide: APP_GUARD, useClass: OperationGuard },
  ],
})
export class AppModule {}
```

**`PermissionEngineModule.forRoot()` 参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `systemConfigs` | `SystemPermissionConfig[]` | 是 | 本系统的权限配置数组 |
| `customFilters` | `Type<BaseDataFilter>[]` | 否 | 自定义数据过滤方法类 |

注册后，以下服务在全局可注入使用：
- `DataFilterService`
- `DataFilterRegistry`
- `PermissionResolverService`
- `MenuAccessGuard`
- `OperationGuard`
- `ColumnFilterInterceptor`

### 4.5 在 Controller 中使用装饰器

```typescript
import {
  RequireMenu,
  RequireOperation,
  ApplyDataFilter,
  ApplyColumnFilter,
} from '@pane/permission-engine';

@Controller('leave-requests')
export class LeaveRequestController {
  constructor(
    private readonly service: LeaveRequestService,
    private readonly dataFilterService: DataFilterService,
  ) {}

  /**
   * 查询列表：需要菜单访问 + view 操作 + 数据行过滤 + 列过滤
   */
  @Get()
  @RequireMenu('oa', 'leave_requests')
  @RequireOperation('oa', 'leave_requests', 'view')
  @ApplyDataFilter('oa', 'leave_requests')
  @ApplyColumnFilter('oa', 'leave_requests')
  findAll(@Req() req) {
    const where = this.dataFilterService.resolveWhereClause(
      req.user, 'oa', 'leave_requests',
    );
    return this.service.findAll(where);
  }

  /**
   * 审批：需要菜单访问 + approve 操作
   */
  @Post(':id/approve')
  @RequireMenu('oa', 'leave_requests')
  @RequireOperation('oa', 'leave_requests', 'approve')
  approve(@Param('id') id: string, @Body() dto: ApproveDto, @Req() req) {
    return this.service.approve(id, dto, req.user);
  }
}
```

### 4.6 在 Service 中应用数据过滤

```typescript
@Injectable()
export class LeaveRequestService {
  constructor(private prisma: PrismaService) {}

  async findAll(dataFilterWhere: Record<string, unknown>) {
    return this.prisma.leaveRequest.findMany({
      where: {
        isDeleted: false,
        ...dataFilterWhere,  // 合并数据过滤条件
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
```

### 4.7 登录时构建 JWT 权限数据

在用户登录时，需要查询该用户所有角色的菜单权限记录，然后使用 `buildUserPermissionMap()` 构建权限映射表并嵌入 JWT：

```typescript
import {
  buildUserPermissionMap,
  type RoleMenuPermissionRecord,
} from '@pane/permission-engine';

@Injectable()
export class AuthService {
  async login(user: User) {
    // 1. 查询用户所有角色的菜单权限记录
    const records: RoleMenuPermissionRecord[] = await this.prisma.roleMenuPermission.findMany({
      where: {
        roleId: { in: userRoleIds },
        isDeleted: false,
      },
    });

    // 2. 构建权限映射表（自动处理多角色权限合并）
    const menuPerms = buildUserPermissionMap(records, systemConfigs);

    // 3. 嵌入 JWT payload
    const payload = {
      sub: user.id,
      tenantId: user.tenantId,
      roles: userRoleCodes,
      menuPerms,  // { "oa:leave_requests": { ops: [...], df: "...", cols: [...] } }
    };

    return { access_token: this.jwtService.sign(payload) };
  }
}
```

**`RoleMenuPermissionRecord` 结构**（对应 `role_menu_permissions` 表）：

```typescript
interface RoleMenuPermissionRecord {
  roleId: string;
  systemCode: string;
  menuCode: string;
  operations: string;       // 逗号分隔: "view,create,update"
  dataFilterCode: string | null;  // 过滤方法代码: "own_dept"
  columns: string;          // 逗号分隔或 "*": "name,phone,email" 或 "*"
}
```

**多角色权限合并规则**（`mergePermissions` 内部自动处理）：
- `ops`：取所有角色操作的并集
- `df`：取 scope 最大的过滤方法（范围最广）
- `cols`：任一角色为 `"*"` 则结果为 `"*"`，否则取并集

---

## 5. API 参考

### 5.1 装饰器

| 装饰器 | 签名 | 说明 |
|--------|------|------|
| `@RequireMenu` | `(system: string, menu: string)` | 要求用户有该菜单的访问权限 |
| `@RequireOperation` | `(system: string, menu: string, operation: string)` | 要求用户有该菜单下的指定操作权限 |
| `@ApplyDataFilter` | `(system: string, menu: string)` | 标记该接口需要应用数据行过滤 |
| `@ApplyColumnFilter` | `(system: string, menu: string)` | 标记该接口的响应需要列过滤 |

### 5.2 服务

#### DataFilterService

```typescript
class DataFilterService {
  /**
   * 根据用户权限解析数据过滤条件。
   * @returns Prisma WHERE 条件片段，合并到业务查询中。
   *          未找到过滤方法时返回 {}。
   */
  resolveWhereClause(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): Record<string, unknown>;
}
```

#### PermissionResolverService

```typescript
class PermissionResolverService {
  /** 获取用户完整的权限映射表 */
  getPermissionMap(user): UserPermissionMap;

  /** 获取用户在某菜单的权限授权信息 */
  getMenuGrant(user, systemCode, menuCode): MenuPermissionGrant | undefined;

  /** 检查用户是否有某菜单的访问权限 */
  hasMenuAccess(user, systemCode, menuCode): boolean;

  /** 检查用户是否有某操作权限 */
  hasOperation(user, systemCode, menuCode, operationCode): boolean;

  /** 获取用户在某菜单下允许查看的列 */
  getAllowedColumns(user, systemCode, menuCode): '*' | string[];

  /** 获取用户在某菜单下的数据过滤方法代码 */
  getDataFilterCode(user, systemCode, menuCode): string | null;
}
```

### 5.3 数据过滤

#### BaseDataFilter（抽象基类）

```typescript
abstract class BaseDataFilter {
  abstract readonly code: string;    // 唯一标识，与配置中 dataFilters.code 对应
  abstract readonly name: string;    // 显示名称

  /**
   * 核心方法：实现数据过滤逻辑。
   * 返回 Prisma WHERE 条件片段。
   * 返回 {} 表示不做额外过滤。
   */
  abstract buildWhereClause(ctx: DataFilterContext): Record<string, unknown>;
}
```

#### DataFilterRegistry

```typescript
class DataFilterRegistry {
  register(filter: BaseDataFilter): void;
  get(code: string): BaseDataFilter | undefined;
  has(code: string): boolean;
  getAll(): BaseDataFilter[];
}
```

### 5.4 工具函数

```typescript
/**
 * 从数据库记录构建 JWT 权限映射表。
 * 自动处理多角色权限合并。
 */
function buildUserPermissionMap(
  records: RoleMenuPermissionRecord[],
  systemConfigs: SystemPermissionConfig[],
): UserPermissionMap;

/**
 * 合并多个角色的权限映射表。
 * ops: 并集 | df: 最高 scope | cols: 并集或 "*"
 */
function mergePermissions(roleMaps: UserPermissionMap[]): UserPermissionMap;
```

---

## 6. 数据过滤方法机制详解

数据过滤采用**策略模式**：开发者编写过滤方法（类），权限设置时选择方法名称，运行时由引擎执行选中的方法。

```
编写过滤方法               权限设置                    运行时
─────────────           ─────────────              ─────────────
class OwnDeptFilter     管理员为角色"普通员工"         用户请求 GET /leave-requests
  code = "own_dept"     的"请假审批"菜单选择           → JWT.menuPerms["oa:leave_requests"].df = "own_dept"
  buildWhereClause()    数据过滤 = "own_dept"         → DataFilterService 查找 code="own_dept" 的 filter
                                                      → 调用 OwnDeptFilter.buildWhereClause(ctx)
                                                      → 返回 { department: { members: { some: { userId } } } }
                                                      → 合并到 Prisma 查询条件
```

**关键约束**：配置中声明的 `dataFilters[].code` 必须有一个对应的已注册 filter 类（内置或自定义），否则运行时会在日志中输出警告并回退到无过滤。

---

## 7. JWT 权限数据结构

```typescript
// JWT Payload 中的 menuPerms 字段
interface JwtPayload {
  sub: string;           // 用户 ID
  tenantId: string;      // 租户 ID
  roles: string[];       // 角色编码数组
  menuPerms: {
    // key: "systemCode:menuCode"
    "oa:leave_requests": {
      ops: ["view", "create"],     // 允许的操作
      df: "own_dept",              // 数据过滤方法代码
      cols: "*"                    // 允许的列（"*" 或列代码数组）
    },
    "oa:attendance": {
      ops: ["view"],
      df: "own_data_only",
      cols: ["employee", "date", "status"]
    }
  }
}
```

---

## 8. 内置过滤器

| code | 名称 | 行为 | 适用场景 |
|------|------|------|---------|
| `all_data` | 全部数据 | `buildWhereClause` 返回 `{}` | 管理员角色，不做数据限制 |
| `own_data_only` | 仅本人创建 | 返回 `{ createdBy: ctx.userId }` | 普通用户只看自己创建的数据 |

这两个过滤器由引擎自动注册，无需在 `customFilters` 中声明。

---

## 9. 完整示例：OA 系统接入

### 目录结构

```
apps/oa-server/
├── src/
│   ├── config/
│   │   └── oa.system-config.ts      # 系统权限配置
│   ├── filters/
│   │   └── own-dept.filter.ts        # 自定义过滤方法
│   ├── modules/
│   │   └── leave-requests/
│   │       ├── leave-requests.controller.ts
│   │       ├── leave-requests.service.ts
│   │       └── leave-requests.module.ts
│   └── app.module.ts
└── package.json
```

### oa.system-config.ts

```typescript
import { defineSystemConfig } from '@pane/permission-engine';

export const oaSystemConfig = defineSystemConfig({
  code: 'oa',
  name: 'OA 办公系统',
  version: '1.0.0',
  menus: [
    {
      code: 'leave_requests',
      name: '请假审批',
      path: '/leave-requests',
      sortOrder: 1,
      operations: [
        { code: 'view', name: '查看' },
        { code: 'create', name: '发起请假' },
        { code: 'approve', name: '审批' },
      ],
      dataFilters: [
        { code: 'all_data', name: '全部数据', scope: 100 },
        { code: 'own_dept', name: '本部门', scope: 50 },
        { code: 'own_data_only', name: '仅本人', scope: 10 },
      ],
      columns: [
        { code: 'applicant', name: '申请人' },
        { code: 'type', name: '请假类型' },
        { code: 'reason', name: '请假原因', sensitive: true },
        { code: 'status', name: '审批状态' },
      ],
    },
  ],
});
```

### own-dept.filter.ts

```typescript
import { Injectable } from '@nestjs/common';
import { BaseDataFilter, DataFilterContext } from '@pane/permission-engine';

@Injectable()
export class OwnDeptFilter extends BaseDataFilter {
  readonly code = 'own_dept';
  readonly name = '本部门数据';

  buildWhereClause(ctx: DataFilterContext): Record<string, unknown> {
    return {
      applicantDeptId: {
        in: /* 查询用户所属部门 ID 的逻辑 */,
      },
    };
  }
}
```

### app.module.ts

```typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule, JwtAuthGuard } from '@pane/server-core';
import { PermissionEngineModule, MenuAccessGuard, OperationGuard } from '@pane/permission-engine';
import { oaSystemConfig } from './config/oa.system-config';
import { OwnDeptFilter } from './filters/own-dept.filter';
import { LeaveRequestsModule } from './modules/leave-requests/leave-requests.module';

@Module({
  imports: [
    PrismaModule,
    PermissionEngineModule.forRoot({
      systemConfigs: [oaSystemConfig],
      customFilters: [OwnDeptFilter],
    }),
    LeaveRequestsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: MenuAccessGuard },
    { provide: APP_GUARD, useClass: OperationGuard },
  ],
})
export class AppModule {}
```

### leave-requests.controller.ts

```typescript
import { Controller, Get, Post, Param, Body, Req } from '@nestjs/common';
import {
  RequireMenu,
  RequireOperation,
  ApplyDataFilter,
  ApplyColumnFilter,
  DataFilterService,
} from '@pane/permission-engine';
import { LeaveRequestService } from './leave-requests.service';

@Controller('leave-requests')
@RequireMenu('oa', 'leave_requests')  // 类级别：整个 Controller 需要菜单权限
export class LeaveRequestController {
  constructor(
    private readonly service: LeaveRequestService,
    private readonly dataFilterService: DataFilterService,
  ) {}

  @Get()
  @RequireOperation('oa', 'leave_requests', 'view')
  @ApplyColumnFilter('oa', 'leave_requests')
  async findAll(@Req() req) {
    const where = this.dataFilterService.resolveWhereClause(
      req.user, 'oa', 'leave_requests',
    );
    return this.service.findAll(where);
  }

  @Post()
  @RequireOperation('oa', 'leave_requests', 'create')
  create(@Body() dto: CreateLeaveRequestDto, @Req() req) {
    return this.service.create(dto, req.user);
  }

  @Post(':id/approve')
  @RequireOperation('oa', 'leave_requests', 'approve')
  approve(@Param('id') id: string, @Body() dto: ApproveDto, @Req() req) {
    return this.service.approve(id, dto, req.user);
  }
}
```

---

## 10. 常见问题

### Q1: 如果只需要内置的 `all_data` 和 `own_data_only` 过滤器，还需要写自定义 filter 吗？

不需要。这两个过滤器由引擎自动注册。只需在配置的 `dataFilters` 中声明它们即可。

### Q2: 多角色权限如何合并？

`buildUserPermissionMap()` 自动处理合并：
- **操作 (ops)**：取并集 — 角色 A 有 `view`，角色 B 有 `create`，合并后有 `view,create`
- **数据过滤 (df)**：取 scope 最大的 — 角色 A 是 `own_data_only`(scope=10)，角色 B 是 `own_dept`(scope=50)，合并后用 `own_dept`
- **列 (cols)**：任一角色为 `"*"` 则结果为 `"*"`，否则取并集

### Q3: `@RequireMenu` 可以放在类级别吗？

可以。放在 `@Controller` 类上表示该 Controller 下所有方法都需要该菜单权限，方法级别可以进一步添加 `@RequireOperation` 细化。

### Q4: 没有 `menuPerms` 的旧版 JWT 会怎样？

Guard 会跳过检查（`if (!user?.menuPerms) return true`），确保向后兼容。升级 JWT 结构后新登录的用户才会携带 `menuPerms`。

### Q5: 数据过滤方法可以注入其他服务吗？

可以。自定义 filter 类使用 `@Injectable()` 装饰器，支持 NestJS 的标准依赖注入。你可以注入 `PrismaService`、其他业务 Service 等来实现复杂的过滤逻辑。

### Q6: 列过滤会影响创建/更新接口吗？

不会。`ColumnFilterInterceptor` 只过滤**响应数据**，不影响请求体。创建和更新操作应通过操作权限 (`@RequireOperation`) 控制。

### Q7: 如何在前端获取权限信息用于 UI 控制？

JWT 解码后的 `menuPerms` 可直接用于前端 UI 控制：
- 菜单是否显示：检查 `menuPerms["oa:leave_requests"]` 是否存在
- 按钮是否显示：检查 `menuPerms["oa:leave_requests"].ops.includes("approve")`
- 列是否显示：检查 `menuPerms["oa:leave_requests"].cols` 是否包含该列
