# 平台核心包清单（Platform Core Packages）

> 本文档是 AI（人工智能）和开发者识别平台基础能力的权威参考。
> 所有 `@pane/*` 作用域的包均为平台核心能力，跨行业复用。
> 标记为 `"platform": true` 的 `package.json` 即视为平台包（platform package，平台包）。

## 命名规范（Naming Convention）

| 后缀 | 语义 | 适用场景 |
|------|------|---------|
| `-engine` | 运行时处理引擎 | 包含独立算法 / 状态机（state machine）/ 编译器（compiler）/ 解析器（parser） |
| `-core` | 基础服务模块 | 提供 NestJS Module / Service / Guard 等 DI（Dependency Injection，依赖注入）构件 |
| `-components` | 前端组件库 | 可复用 React 组件（无页面路由） |
| 无后缀 | 共享类型层 | 纯类型定义 + 常量，前后端共用 |

## 作用域约定（Scope Convention）

| 作用域 | 含义 | 示例 |
|--------|------|------|
| `@pane/*` | 平台核心能力（跨行业通用） | `@pane/server-core`、`@pane/lifecycle-engine` |
| `@pane-mdg/*` | 行业业务层（当前：玻璃制造，glass manufacturing） | `@pane-mdg/shared`、`@pane-mdg/server` |

## 平台包完整清单（Platform Package Inventory）

> 所有列出的包，其 `package.json` 必须显式标注 `"platform": true`。
> 该字段是 AI 与扫描脚本判定「是否平台核心」的唯一权威信号。

### 后端基础设施（Backend Infrastructure）

| 包名 | 类型 | 职责 |
|------|------|------|
| `@pane/server-core` | core | 服务端核心：PrismaService、CRUD（增删改查）框架、DomainRegistry（域注册表）、通用 DTO（Data Transfer Object，数据传输对象）/ 常量 / 工具 |
| `@pane/permission-engine` | engine | RBAC（Role-Based Access Control，基于角色的访问控制）权限计算引擎，含 4 层（菜单 / 操作 / 数据过滤 / 列过滤） |
| `@pane/lifecycle-engine` | engine | 状态机（state machine）+ 流程 Gate（门控）+ 审批（approval）子模块 |
| `@pane/metadata-engine` | engine | EAV（Entity-Attribute-Value，实体-属性-值）特征定义 / 绑定 / 值 / 继承解析引擎 |
| `@pane/iam-core` | core | 身份认证（IAM，Identity and Access Management）：Auth / Users / Tenants / Guard / 超管管理 |
| `@pane/notification-core` | core | 通知基础设施：邮件（Resend）/ 短信（阿里云 SMS）/ BullMQ 队列 |

### 前端基础设施（Frontend Infrastructure）

| 包名 | 类型 | 职责 |
|------|------|------|
| `@pane/web-core` | core | 前端核心：公共 Store（状态仓） / Hook（钩子） / 布局组件 / API Client（接口客户端） |
| `@pane/mobile-core` | core | 移动端核心（Taro 小程序）：Auth Store（认证状态仓） / API Client |
| `@pane/form-blocks` | components | 前端表单区块组件库（复用于 admin 后台与移动端） |

### 共享与资源层（Shared & Assets）

| 包名 | 类型 | 职责 |
|------|------|------|
| `@pane/shared` | shared | 平台前后端共用类型定义、Zod Schema（验证模式）、枚举、常量 |
| `@pane/assets` | assets | 平台共享静态资源（logo / 图片） |

### 跨行业共享层（Cross-Industry Shared）

| 包名 | 类型 | 职责 |
|------|------|------|
| `@pane-mdg/shared` | shared | 玻璃行业前后端共用类型 + 枚举 + 常量；尽管作用域为 `@pane-mdg/*`，仍纳入平台基础层（共享基础设施性质） |

## 非平台包（Non-Platform Packages）

> 以下包**不标注** `"platform": true`，因其包含行业特定（domain-specific，业务特定）配置。

| 包名 | 类型 | 不纳入原因 |
|------|------|-----------|
| `@pane/permission-configs` | configs | 内置 iam / mdg（玻璃制造）行业的预构建权限配置，业务特定 |

## 依赖方向规则（Dependency Direction）

```
业务域（apps/server/src/domains/*）
    ↓
平台核心包（@pane/*）
    ↓
server-core / web-core
    ↓
shared
```

**铁律（Iron Rule）**：平台包不得反向依赖业务域代码。

## 元数据字段（Metadata Field）

每个平台包的 `package.json` 必须紧跟 `"private": true` 之后声明 `"platform": true`：

```json
{
  "name": "@pane/server-core",
  "version": "0.1.0",
  "private": true,
  "platform": true,
  "main": "./dist/index.js"
}
```

该字段供以下场景使用：

- **AI 决策（AI Decision）**：识别"该包是否平台核心，修改前需更高谨慎度"
- **依赖审计（Dependency Audit）**：扫描业务域是否反向依赖了非平台包
- **CI 守卫（CI Guard）**：未来可加入 Husky pre-commit（提交前钩子）扫描

## 维护规约（Maintenance Convention）

1. 新增平台包 → 必须同步更新本文档与 `package.json` 元数据；
2. 删除 / 重命名平台包 → 必须先 ADR（Architecture Decision Record，架构决策记录）评估对所有依赖方的影响；
3. 平台包不允许 `import` 任何 `@pane-mdg/*`（除 `@pane-mdg/shared` 已纳入共享基础设施例外）；
4. 行业业务层（`@pane-mdg/*`）可自由依赖平台包，不可反向。
