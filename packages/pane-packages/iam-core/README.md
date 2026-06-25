# @pane/iam-core 集成指南

> 模块化单体架构下的身份与访问管理（IAM，Identity and Access Management）核心包，提供认证、用户管理、租户管理、租户设置和跨域集成服务。

## 目录

- [1. 概述](#1-概述)
- [2. 架构总览](#2-架构总览)
- [3. 快速接入](#3-快速接入)
  - [3.1 添加依赖](#31-添加依赖)
  - [3.2 注册 IamModule](#32-注册-iammodule)
  - [3.3 提供跨域契约实现](#33-提供跨域契约实现)
- [4. 核心模块详解](#4-核心模块详解)
  - [4.1 Auth 模块（认证）](#41-auth-模块认证)
  - [4.2 Users 模块（用户管理）](#42-users-模块用户管理)
  - [4.3 Tenants 模块（租户管理）](#43-tenants-模块租户管理)
  - [4.4 TenantSettings 模块（租户设置）](#44-tenantsettings-模块租户设置)
  - [4.5 IamIntegration 模块（跨域集成）](#45-iamintegration-模块跨域集成)
- [5. API 参考](#5-api-参考)
  - [5.1 核心 Service](#51-核心-service)
  - [5.2 Guard](#52-guard)
  - [5.3 DTO](#53-dto)
  - [5.4 常量与类型](#54-常量与类型)
- [6. 跨域契约](#6-跨域契约)
- [7. 配置项](#7-配置项)
- [8. 完整示例：宿主应用接入](#8-完整示例宿主应用接入)
- [9. 常见问题](#9-常见问题)

---

## 1. 概述

`@pane/iam-core` 是 IAM 域的核心包，在模块化单体架构下承担全平台的身份认证、用户生命周期、租户生命周期、租户设置和跨域集成职责：

| 能力 | 说明 |
|------|------|
| 认证（Auth） | JWT 双 Token（AccessToken + Opaque RefreshToken）+ 登录限流 + 短信验证码登录 + 密码管理 |
| 用户管理（Users） | CRUD + 密码哈希 + 成员关系查询 + API 权限缓存 |
| 租户管理（Tenants） | User-First 统一创建流程 + 审批流 + 自动初始化（MDM 种子 + Billing 订阅 + 默认设置） |
| 租户设置（TenantSettings） | KV 设置项 CRUD + 批量 upsert + category 分组 |
| 跨域集成（IamIntegration） | 直接 DB 操作替代 HTTP 调用，提供 `IamIntegrationProvider` 接口供其他域消费 |

**核心设计原则**：
- User-First 模型：先创建用户，再创建租户，Owner（所有者）不可变更
- 双 Token 机制：JWT AccessToken（短期）+ Opaque RefreshToken（SHA-256 哈希存储，轮换式刷新）
- 权限用户直绑：`IamUserMenuPermission` 直接绑定到 membershipId（成员关系 ID），不再依赖角色中间表

---

## 2. 架构总览

```
┌──────────────────────────────────────────────────────────────────┐
│                     @pane/iam-core                               │
│                                                                  │
│  ┌──────────────────┐  ┌──────────────────┐  ┌────────────────┐ │
│  │    AuthModule     │  │   UsersModule    │  │  TenantsModule │ │
│  │  AuthService      │  │  UsersService    │  │ TenantsService │ │
│  │  AuthTokenService │  │  SuperAdminsSvc  │  │  TenantsCrud   │ │
│  │  AuthPermission   │  │  IamUsersCrud    │  │                │ │
│  │  LoginThrottle    │  │  UserMenuPerm    │  │                │ │
│  │  TokenCache       │  │                  │  │                │ │
│  │  JwksService      │  │                  │  │                │ │
│  │  IamTokenStrategy │  │                  │  │                │ │
│  │  InternalAuthGuard│  │                  │  │                │ │
│  └──────┬───────────┘  └──────┬───────────┘  └──────┬────────┘ │
│         │                       │                       │        │
│  ┌──────┴───────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ TenantSettings│  │IamIntegration │  │    Contracts            │ │
│  │    Module     │  │    Module      │  │ IAM_INTEGRATION_PROVIDER│ │
│  │ SettingsService│  │  Integration  │  │ SMS_PROVIDER            │ │
│  │              │  │    Service     │  │ BILLING_PROVIDER         │ │
│  └──────┬───────┘  └──────┬───────┘  │ MDM_TENANT_SEEDER        │ │
│         │                  │          │ REDIS_CLIENT              │ │
│         │                  │          └──────────────────────────┘ │
│                                                                  │
│  ┌──────────────────┐  ┌──────────────────────────────────────┐ │
│  │  Shared Constants │  │     IamModule（顶层聚合模块）          │ │
│  │  PLATFORM_TENANT  │  │     组合 Auth+Users+Tenants+Settings+ │ │
│  │  PERMISSIONS      │  │     Integration，导出 Auth+Integration│ │
│  │  ROLE_SCOPES      │  └──────────────────────────────────────┘ │
│  └──────────────────┘                                           │
└──────────────────────────────────────────────────────────────────┘
        ▲                ▲                    ▐
        │                │                    │
   MDM 域           Billing 域           WMS 域
   (消费 IamIntegration) (消费 IamIntegration)  (消费 IamIntegration)
```

---

## 3. 快速接入

### 3.1 添加依赖

在宿主应用的 `package.json` 中添加：

```json
{
  "dependencies": {
    "@pane/iam-core": "workspace:*",
    "@pane/server-core": "workspace:*",
    "@pane/permission-engine": "workspace:*"
  }
}
```

### 3.2 注册 IamModule

在 `AppModule` 中导入 `IamModule`（聚合所有子模块）：

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  PrismaModule,
  TenantModule,
  JwtAuthGuard,
  TenantGuard,
} from '@pane/server-core';
import { IamModule } from '@pane/iam-core';
import { PermissionEngineModule, MenuAccessGuard, OperationGuard } from '@pane/permission-engine';

@Module({
  imports: [
    PrismaModule,
    TenantModule.forRoot({
      isolatedModels: ['iamUser', 'iamTenantMembership', 'iamRefreshToken', 'iamUserMenuPermission', 'tenant', 'tenantSetting'],
    }),
    IamModule,
    PermissionEngineModule.forRoot({
      systemConfigs: [/* 你的系统权限配置 */],
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: MenuAccessGuard },
    { provide: APP_GUARD, useClass: OperationGuard },
  ],
})
export class AppModule {}
```

### 3.3 提供跨域契约实现

`IamModule` 内部通过 DI（依赖注入）消费多个跨域 Provider Token，宿主应用必须提供对应实现：

```typescript
// src/contracts/sms.provider.ts — 短信服务商实现
import { Module } from '@nestjs/common';
import { SMS_PROVIDER, AliyunSmsProvider } from '@pane/notification-core';

@Module({
  providers: [
    { provide: SMS_PROVIDER, useClass: AliyunSmsProvider },
  ],
  exports: [SMS_PROVIDER],
})
export class SmsProviderModule {}
```

```typescript
// src/contracts/billing.provider.ts — 计费域实现
import { Module } from '@nestjs/common';
import { BILLING_PROVIDER, type BillingProvider } from '@pane/iam-core';

class SimpleBillingProvider implements BillingProvider {
  async provisionTenantSubscription(params) { /* ... */ }
  async adjustExpiry(params) { /* ... */ }
  async checkEntitlement(params) { /* ... */ }
}

@Module({
  providers: [
    { provide: BILLING_PROVIDER, useClass: SimpleBillingProvider },
  ],
  exports: [BILLING_PROVIDER],
})
export class BillingProviderModule {}
```

```typescript
// src/contracts/mdm-tenant-seeder.provider.ts — MDM 种子数据实现
import { Module } from '@nestjs/common';
import { MDM_TENANT_SEEDER, type MdmTenantSeederProvider } from '@pane/iam-core';

class MdmTenantSeeder implements MdmTenantSeederProvider {
  async seedTenant(tenantId: string, industryCode: string) { /* ... */ }
}

@Module({
  providers: [
    { provide: MDM_TENANT_SEEDER, useClass: MdmTenantSeeder },
  ],
  exports: [MDM_TENANT_SEEDER],
})
export class MdmTenantSeederModule {}
```

---

## 4. 核心模块详解

### 4.1 Auth 模块（认证）

**AuthService** — 认证核心服务：

| 方法 | 说明 |
|------|------|
| `login(dto)` | 智能两步登录：单 membership 自动选择，多 membership 返回列表 |
| `selectIdentity(dto)` | 第二步：选择 membership，用 preAuthToken 交换正式 Token |
| `switchIdentity(userId, dto)` | 已认证用户切换到另一个 membership |
| `register(dto)` | 自助注册：创建用户 + membership |
| `getMe(userId, membershipId?)` | 获取当前用户信息 + menuPerms |
| `refresh(refreshToken)` | Opaque RefreshToken 轮换式刷新 |
| `introspect(token)` | JWT Token 解析 |
| `revoke(refreshToken)` | 撤销单个 RefreshToken（登出） |
| `revokeAllForUser(userId)` | 撤销用户所有 Token（密码修改后） |
| `changePassword(userId, oldPwd, newPwd)` | 修改密码 + 撤销所有 Token |
| `loginSendCode(phone)` | 发送短信验证码（防枚举） |
| `loginByCode(phone, code, rememberMe?)` | 短信验证码登录 |
| `forgotPasswordSendCode(phone)` | 忘记密码发送验证码 |
| `resetPasswordByCode(phone, code, newPwd)` | 验证码重置密码 |

**双 Token 机制**：
- AccessToken：JWT，短期（默认 15 分钟），包含 `sub / username / tenantId / membershipId / scope / departmentIds`
- RefreshToken：Opaque（SHA-256 哈希存储），7 天（rememberMe 时 30 天），轮换式刷新（旧 Token 删除 + 新 Token 创建在同一事务内）

**JWT scope（作用域）判定**：
- `partnerId` 存在 → `scope = 'partner'`（合作伙伴）
- `tenantId === PLATFORM_TENANT_ID` → `scope = 'platform'`（平台超管）
- 否则 → `scope = 'tenant'`（普通租户成员）

**LoginThrottleService** — Redis 登录限流：
- 连续 5 次失败 → 锁定 15 分钟
- 成功登录 → 重置计数器
- Redis 异障 → 降级为不锁定

**InternalAuthGuard** — 内部服务间认证 Guard，验证 `X-Internal-Token` 请求头。

### 4.2 Users 模块（用户管理）

**UsersService** — 继承 `BaseCrudService`，扩展：

| 方法 | 说明 |
|------|------|
| `findAll(query)` | 分页列表，支持搜索和 status 过滤 |
| `findOne(id)` | 单条查询 |
| `create(dto)` | 创建用户（短信验证码 + 密码哈希） |
| `update(id, dto)` | 更新用户（含权限同步到 IamUserMenuPermission） |
| `getUserPermissions(userId)` | 解析 API 权限码（Redis 缓存 5 分钟） |

**SuperAdminsService** — 平台超管专属管理接口。

**UserMenuPermissionsService** — 用户级菜单权限 CRUD，直接绑定到 membershipId。

**IamUsersCrud** — IAM 用户 Prisma 操作的 CRUD helper（隔离直接 Prisma 调用）。

### 4.3 Tenants 模块（租户管理）

**TenantsService** — User-First 统一租户生命周期：

| 方法 | 说明 |
|------|------|
| `findAll(query)` | 分页列表（含 owner 信息） |
| `findOne(id)` | 单条详情（含关联统计） |
| `findByCode(code)` | 按编码查询（子域名解析） |
| `getIndustriesForRegistration()` | 获取注册可选行业列表 |
| `create(dto)` | User-First 创建（验证码 → 用户 → 租户 → membership → 全权限标记 → 自动初始化） |
| `update(id, dto)` | 更新租户名（Owner 不可变更） |
| `resetPassword(id, newPwd)` | 重置 Owner 密码 |
| `approve(id, dto)` | 审批通过（PENDING_APPROVAL → ACTIVE） |
| `reject(id, dto)` | 审批驳回 |
| `suspend(id, updatedBy?)` | 停用租户 |

**自动初始化流程**（`autoInitialize`）：
1. 种子 MDM 主数据（通过 `MDM_TENANT_SEEDER` 契约）
2. 创建 Billing 订阅（通过 `BILLING_PROVIDER` 契约）
3. 创建默认设置项（TenantSetting）

### 4.4 TenantSettings 模块（租户设置）

**TenantSettingsService** — KV 设置项管理：

| 方法 | 说明 |
|------|------|
| `findAll(params)` | 按 tenantCode + category 查询 |
| `findOne(id)` | 单条查询 |
| `upsert(data)` | 单条 upsert（复合唯一键：tenantCode + category + key） |
| `batchUpsert(items)` | 批量 upsert |
| `getValue(tenantCode, category, key)` | 获取单个值 |
| `remove(id)` | 删除 |

### 4.5 IamIntegration 模块（跨域集成）

**IamIntegrationService** — 直接 DB 操作，替代原 HTTP 调用：

| 方法 | 说明 |
|------|------|
| `createUser(params)` | 创建 IAM 用户（无短信验证码要求） |
| `resetUserPassword(userId, newPwd)` | 重置密码 |
| `deleteUser(userId)` | 软删除（回滚用） |
| `createMembership(params)` | 创建成员关系 |
| `deleteMembership(membershipId)` | 软删除（回滚用） |
| `createCustomerPortalUser(params)` | 两步封装：创建用户 + 客户成员关系 |
| `createEmployeeUser(params)` | 两步封装：创建用户 + 员工成员关系 |
| `listRoles(_scope)` | 已废弃，返回空数组 |
| `listMembers(query?)` | 查询成员列表 |
| `queryTenantMembers(tenantId, params?)` | 分页查询租户成员（跨域消费） |
| `listTenantMembers(tenantId)` | 前端审批人选择器专用 |
| `getUserById(userId)` | 按用户 ID 获取成员信息 |

---

## 5. API 参考

### 5.1 核心 Service

#### AuthService

```typescript
class AuthService {
  login(dto: LoginDto): Promise<AuthResponse>;
  selectIdentity(dto: SelectIdentityDto): Promise<AuthResponse>;
  switchIdentity(userId: string, dto: SwitchIdentityDto): Promise<AuthResponse>;
  register(dto: RegisterDto): Promise<AuthResponse>;
  getMe(userId: string, membershipId?: string): Promise<UserInfo>;
  refresh(refreshToken: string): Promise<AuthResponse>;
  introspect(token: string): Record<string, unknown>;
  revoke(refreshToken: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
  changePassword(userId: string, oldPassword: string, newPassword: string): Promise<{ success: boolean }>;
  loginSendCode(phone: string): Promise<{ message: string }>;
  loginByCode(phone: string, code: string, rememberMe?: boolean): Promise<AuthResponse>;
  forgotPasswordSendCode(phone: string): Promise<{ message: string }>;
  resetPasswordByCode(phone: string, code: string, newPassword: string): Promise<{ success: boolean }>;
}
```

#### AuthTokenService

```typescript
class AuthTokenService {
  refresh(refreshToken: string): Promise<AuthResponse>;
  buildAuthResponse(user, membership, rememberMe?, allMemberships?): Promise<AuthResponse>;
  generateRefreshToken(): string;  // crypto.randomBytes(48).base64url
  hashToken(token: string): string; // SHA-256
}
```

#### AuthPermissionService

```typescript
class AuthPermissionService {
  buildMenuPerms(membershipId: string): Promise<UserPermissionMap>;
}
```

#### LoginThrottleService

```typescript
class LoginThrottleService {
  isLocked(username: string): Promise<{ locked: boolean; remainingSeconds?: number }>;
  recordFailure(username: string): Promise<{ remainingAttempts: number; locked: boolean }>;
  recordSuccess(username: string): Promise<void>;
}
```

### 5.2 Guard

#### InternalAuthGuard

验证 `X-Internal-Token` 请求头，用于内部服务间调用认证。

```typescript
// 在 Controller 方法上使用
@UseGuards(InternalAuthGuard)
@Get('internal/users')
async getInternalUsers() { /* ... */ }
```

### 5.3 DTO

#### CreateUserDto

```typescript
class CreateUserDto {
  username: string;
  password: string;
  realName?: string;
  phone?: string;
  email?: string;
  phoneVerificationCode?: string;
}
```

### 5.4 常量与类型

#### PERMISSIONS

```typescript
const PERMISSIONS = {
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  ROLE_CREATE: 'role:create',
  ROLE_READ: 'role:read',
  ROLE_UPDATE: 'role:update',
  ROLE_DELETE: 'role:delete',
  MEMBERSHIP_CREATE: 'membership:create',
  MEMBERSHIP_READ: 'membership:read',
  MEMBERSHIP_UPDATE: 'membership:update',
  MEMBERSHIP_DELETE: 'membership:delete',
  OPERATION_LOG_READ: 'operation-log:read',
  TENANT_SETTING_READ: 'mdm:tenant-setting:read',
  TENANT_SETTING_UPDATE: 'mdm:tenant-setting:update',
  TENANT_SUBSCRIPTION_READ: 'mdm:tenant-subscription:read',
  TENANT_SUBSCRIPTION_UPDATE: 'mdm:tenant-subscription:update',
  TENANT_NOTIFICATION_READ: 'mdm:tenant-notification:read',
  TENANT_NOTIFICATION_UPDATE: 'mdm:tenant-notification:update',
} as const;
```

#### ROLE_SCOPES

```typescript
const ROLE_SCOPES = {
  PLATFORM: 'platform',
  TENANT: 'tenant',
  PARTNER: 'partner',
} as const;
```

#### PLATFORM_TENANT_ID

```typescript
const PLATFORM_TENANT_ID = '00000000000000000000000001';  // ULID 格式（26 字符）
```

---

## 6. 跨域契约

### IAM_INTEGRATION_PROVIDER

```typescript
const IAM_INTEGRATION_PROVIDER: unique symbol;

interface IamIntegrationProvider {
  createUser(params: IamCreateUserParams): Promise<IamUserResult>;
  createMembership(params: IamCreateMembershipParams): Promise<IamMembershipResult>;
  createCustomerPortalUser(params: IamCreateCustomerPortalUserParams): Promise<{ userId: string; membershipId: string }>;
  createEmployeeUser(params: IamCreateEmployeeUserParams): Promise<{ userId: string; membershipId: string }>;
  deleteUser(userId: string): Promise<void>;
  deleteMembership(membershipId: string): Promise<void>;
  listMembers(query?): Promise<unknown>;
  queryTenantMembers(tenantId: string, params?: IamMemberQueryParams): Promise<{ data: IamMemberInfo[]; total: number }>;
}
```

宿主应用在 `apps/server/src/contracts/iam.provider.ts` 中 re-export 此 Symbol（确保跨包一致性）。

### SMS_PROVIDER

```typescript
const SMS_PROVIDER: unique symbol;

interface SmsProvider {
  sendCode(phone: string): Promise<void>;
  verify(phone: string, code: string): Promise<boolean>;
}
```

实际实现由 `@pane/notification-core` 提供（如 `AliyunSmsProvider` 或 `ConsoleSmsProvider`）。

### BILLING_PROVIDER

```typescript
const BILLING_PROVIDER: unique symbol;

interface BillingProvider {
  provisionTenantSubscription(params: BillingProvisionParams): Promise<BillingProvisionResult>;
  adjustExpiry(params: BillingAdjustExpiryParams): Promise<void>;
  checkEntitlement(params: BillingEntitlementCheck): Promise<boolean>;
}
```

### MDM_TENANT_SEEDER

```typescript
const MDM_TENANT_SEEDER: unique symbol;

interface MdmTenantSeederProvider {
  seedTenant(tenantId: string, industryCode: string): Promise<TenantSeedCounts>;
}
```

### REDIS_CLIENT

```typescript
const REDIS_CLIENT: unique symbol;
// 注入 ioredis Redis 客户端实例
```

---

## 7. 配置项

### 环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `DATABASE_URL` | 是 | PostgreSQL 连接字符串 |
| `JWT_PRIVATE_KEY` | 是* | RSA 私钥（RS256 签名），PEM 格式 |
| `JWT_PUBLIC_KEY` | 是* | RSA 公钥（RS256 验证），PEM 格式 |
| `JWT_SECRET` | 是* | 对称密钥（HS256，仅开发环境） |
| `JWT_EXPIRATION` | 否 | JWT 过期时间（默认 `15m`） |
| `REDIS_URL` | 是 | Redis 连接字符串（用于登录限流 + Token 缓存） |

> *生产环境必须提供 `JWT_PRIVATE_KEY` + `JWT_PUBLIC_KEY`（RS256）；开发环境可使用 `JWT_SECRET`（HS256）。

### AuthModule JWT 配置

AuthModule 通过 `JwtModule.registerAsync()` 自动从环境变量读取密钥配置：
- 优先 RSA（privateKey + publicKey → RS256）
- 生产环境缺少 RSA 密钥 → 启动报错
- 开发环境回退 HS256（secret）

---

## 8. 完整示例：宿主应用接入

### 目录结构

```
apps/server/src/
├── contracts/
│   ├── iam.provider.ts       # re-export IAM_INTEGRATION_PROVIDER Symbol
│   ├── sms.provider.ts       # re-export SMS_PROVIDER Symbol
│   ├── billing.provider.ts   # BillingProvider 实现
│   └── mdm-tenant-seeder.provider.ts  # MdmTenantSeeder 实现
├── redis/
│   └── redis.module.ts       # 提供 REDIS_CLIENT
├── app.module.ts             # 组合所有模块
└── main.ts                   # 启动引导
```

### app.module.ts

```typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule, TenantModule, JwtAuthGuard, TenantGuard } from '@pane/server-core';
import { IamModule } from '@pane/iam-core';
import { PermissionEngineModule } from '@pane/permission-engine';
import { NotificationCoreModule, AliyunSmsProvider, SMS_PROVIDER } from '@pane/notification-core';
import { RedisModule } from './redis/redis.module';
import { BillingProviderModule } from './contracts/billing.provider';
import { MdmTenantSeederModule } from './contracts/mdm-tenant-seeder.provider';
import { iamSystemConfig } from './config/iam.system-config';

@Module({
  imports: [
    PrismaModule,
    TenantModule.forRoot({
      isolatedModels: ['iamUser', 'iamTenantMembership', 'iamRefreshToken', 'tenant', 'tenantSetting'],
    }),
    RedisModule,
    IamModule,
    NotificationCoreModule.forRoot({ /* 配置 */ }),
    PermissionEngineModule.forRoot({
      systemConfigs: [iamSystemConfig],
    }),
    BillingProviderModule,
    MdmTenantSeederModule,
    // 其他业务域模块...
  ],
  providers: [
    { provide: SMS_PROVIDER, useClass: AliyunSmsProvider },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
  ],
})
export class AppModule {}
```

### contracts/iam.provider.ts（re-export shim）

```typescript
// 确保 Symbol identity 跨包一致
export { IAM_INTEGRATION_PROVIDER } from '@pane/iam-core';
```

---

## 9. 常见问题

### Q1: 登录返回的 AuthResponse 结构是什么？

```typescript
{
  type: 'authenticated',
  accessToken: 'eyJ...',               // JWT（短期）
  refreshToken: 'abc123...',            // Opaque Token（长期）
  user: {
    id, username, realName, email, phone, status,
    tenantId,                           // 当前 membership 的 tenantId
    membership: { id, tenantId, sourceType, displayName, status, tenantCode, tenantName, identityType, memberType },
    roles: [],                          // 已废弃，保留空数组向下兼容
    menuPerms: { ... },                 // 权限映射表
    allMemberships: [{ id, tenantId, sourceType, displayName, status }],
  }
}
```

### Q2: 为什么 Owner（所有者）不可变更？

Owner 是租户创建时唯一绑定的超级管理员，对标 Auth0 Organization Owner / Azure AD Global Admin。变更 Owner 需要专门的"所有权转移"流程（尚未实现），而非普通 update。

### Q3: 多 membership 用户如何切换身份？

前端调用 `POST /auth/switch-identity` 接口，传入 `membershipId`，后端重新签发 JWT（tenantId / scope / menuPerms 全部更新）。

### Q4: IamIntegrationService 和 AuthService 的 createUser 有什么区别？

- `AuthService.register()`：自助注册流程，需短信验证码
- `IamIntegrationService.createUser()`：内部管理流程，无需验证码，用于租户管理员创建员工/客户

### Q5: 登录限流 Redis 异障时怎么办？

降级策略：Redis 不可用时视为"未锁定"（不阻断登录），失败计数不记录。保障核心登录流程不受基础设施故障影响。

### Q6: 权限表从 IamRoleMenuPermission 迁移到 IamUserMenuPermission 后，角色相关接口还有效吗？

`IamIntegrationService.listRoles()` 返回空数组（兼容接口），`roles` 字段在 JWT 和 API 响应中保留为空数组。角色模型已废弃，权限直绑 membershipId。