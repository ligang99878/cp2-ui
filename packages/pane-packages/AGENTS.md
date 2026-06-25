# AGENTS.md — pane-packages

> pane 生态共享 npm 包集合，通过 git submodule 分发到各业务项目。需要具体 API 时直接读各包 `src/index.ts`。

## 包总览

| 包名 | 用途 | 入口 |
|------|------|------|
| `@pane/shared` | 共享类型定义与 Zod Schema | `shared/src/index.ts` |
| `@pane/server-core` | NestJS 后端基础设施：认证、Guards、租户隔离、CRUD、文件存储 | `server-core/src/index.ts` |
| `@pane/web-core` | React 前端基础设施：Auth、API Client、布局、CRUD 组件、设计 Token | `web-core/src/index.ts` |
| `@pane/mobile-core` | Taro 小程序：Auth Store、API Client | `mobile-core/src/index.ts` |
| `@pane/permission-engine` | 4 层权限引擎（菜单/操作/数据过滤/列过滤） | `permission-engine/src/index.ts` |
| `@pane/permission-configs` | 预构建权限配置（iam、mdg） | `permission-configs/src/index.ts` |
| `@pane/codegen` | 基于 MDG 实体类型元数据的代码生成 CLI | `codegen/src/index.ts` |
| `@pane/assets` | 共享静态资源 | `assets/` |

## 包间依赖

```
@pane/shared              (依赖 zod)
    ^
@pane/server-core         (依赖 shared + NestJS + Passport + Prisma)
@pane/web-core            (依赖 shared; peers: react, antd, zustand, axios, @tanstack/react-query, next)
@pane/mobile-core         (依赖 shared; peers: @tarojs/taro, zustand)
@pane/permission-engine   (依赖 shared + NestJS)
@pane/permission-configs  (依赖 permission-engine)
```

## 认证架构（核心决策）

IAM 与业务子系统采用**同进程模块化单体**部署，认证走本地 JWT 验签：

```
用户登录 → IAM 颁发 JWT accessToken + refreshToken
    ↓
前端请求 Header: Authorization: Bearer {accessToken}
    ↓
后端 IamTokenStrategy（同进程）直接使用 IAM 的 JwtService 本地 verify：
  └── RS256 公钥验签（生产）/ HS256 对称验签（开发应急）
    ↓
验证通过 → request.user 注入（含 userId, tenantId, roles, apiResources）
```

**零网络往返**：IAM 与业务全部运行在同一 NestJS 进程，`JwtService` 直接注入。

**未来拆分预留**：IAM 仍暂依然暴露 `/auth/jwks` 端点，供后续 IAM 拆分为独立服务后接入。

**关键约定**：Token 刷新走 IAM 路由（`/auth/refresh`），业务域不参与。

---

## 后端接入（NestJS）

server-core 不再提供认证 Guard 模板，认证 Guard 由各 app 本地实现。mdg-server 参考实现：`apps/server/src/common/guards/iam-token-auth.guard.ts`（`AuthGuard('iam-token')` 包装 + `@Public()` 豁免 + `AUTH_DISABLED` 开发旁路）。

```typescript
// app.module.ts — 全局 Guard 注册
import { APP_GUARD } from '@nestjs/core';
import { TenantGuard } from '@pane/server-core';
import { IamModule } from './domains/iam';
import { IamTokenAuthGuard } from './common/guards/iam-token-auth.guard';

@Module({
  imports: [IamModule],   // IamModule 自带 PassportModule（defaultStrategy: 'iam-token'）
  providers: [
    { provide: APP_GUARD, useClass: IamTokenAuthGuard },  // L1 认证
    { provide: APP_GUARD, useClass: TenantGuard },        // L2 租户隔离
  ],
})
export class AppModule {}
```

```typescript
// main.ts — bootstrapApp 自动注册全局前缀/Swagger/验证管道/CORS
import { bootstrapApp } from '@pane/server-core';
const app = await NestFactory.create(AppModule);
await bootstrapApp(app, { swagger: { title: 'My API', version: '1.0' }, cors: true });
await app.listen(3003);
```

Controller 中用 `@CurrentUser()` 获取用户，`@Public()` 标记公开接口，`@Permissions('mdg:item:create')` 声明权限。

---

## 前端集成（React/Next.js）

```typescript
// api-client.ts — 创建 API 客户端
import { createApiClient } from '@pane/web-core';

export const apiClient = createApiClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/mdm',
  // refreshBaseURL 指向同一 mdg-server 的 /mdm 前缀（IAM 路由挂在 /mdm/auth/* 下）
  refreshBaseURL: 'http://localhost:3003/mdm',
  onUnauthorized: () => { window.location.href = '/login'; },
});
```

`createApiClient` 自动处理：注入 Bearer + X-Tenant-Id header、token 主动刷新、401 重试、响应解包。

```tsx
// layout.tsx — AuthGuard + TenantGuard 包裹
import { AuthGuard, TenantGuard } from '@pane/web-core';
<AuthGuard loginUrl="/login" apiClient={apiClient}>
  <TenantGuard apiClient={apiClient}>{children}</TenantGuard>
</AuthGuard>
```

登录流程：`POST /auth/login` → 返回 `type: 'authenticated'`（单身份）或 `type: 'select-identity'`（多身份需选租户）→ 调用 `useAuthStore.getState().setAuth(user, accessToken, refreshToken)`。

---

## 移动端集成（Taro）

```typescript
import { createMobileApiClient } from '@pane/mobile-core';
export const api = createMobileApiClient({
  baseURL: 'http://192.168.1.100:3002/api',
  refreshBaseURL: 'http://192.168.1.100:3001/api',
  onUnauthorized: () => { Taro.navigateTo({ url: '/pages/login/index' }); },
});
```

基于 `Taro.request`，行为与 web 版 apiClient 一致。Auth Store API 同 web-core。

---

## 权限引擎集成（可选）

```typescript
import { defineSystemConfig, PermissionEngineModule } from '@pane/permission-engine';

const config = defineSystemConfig({
  system: 'my-system', name: '我的系统',
  menus: [{ code: 'orders', name: '订单', ops: ['view', 'create', 'edit', 'delete'] }],
});

@Module({ imports: [PermissionEngineModule.forRoot({ systemConfigs: [config] })] })
export class AppModule {}
```

Controller 使用 `@RequireMenu()` / `@RequireOperation()` 装饰器。

---

## 环境变量

### 后端

| 变量 | 必填 | 说明 |
|------|------|------|
| `JWT_SECRET` | 是（HS256）| IAM 签发与 mdg 验签 JWT 使用的对称密钥；生产推荐改用 RS256 密钥对 |
| `AUTH_DISABLED` | 否 | `true` 绕过认证（仅开发环境） |
| `DEV_TENANT_ID` | 否 | AUTH_DISABLED 时的 mock 租户 ID |

### 前端

| 变量/参数 | 说明 |
|-----------|------|
| `NEXT_PUBLIC_API_URL` | 后端 API 地址 |
| `createApiClient.refreshBaseURL` | Token 刷新路由前缀（指向同一 mdg-server）|

---

## IAM 认证端点速查

所有路径前缀：`/mdm/auth`（mdg-server 全局前缀 `mdm` + IAM 域 `auth` 路由）

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/mdm/auth/login` | 登录（公开）|
| `POST` | `/mdm/auth/select-identity` | 多身份选择租户（公开）|
| `POST` | `/mdm/auth/refresh` | 刷新 token |
| `POST` | `/mdm/auth/logout` | 登出 |
| `GET`  | `/mdm/auth/jwks` | JWKS 公钥（公开，预留供拆分后独立认证使用）|
| `GET`  | `/mdm/auth/me` | 当前用户信息 |
| `POST` | `/mdm/auth/switch-identity` | 切换成员身份 |
