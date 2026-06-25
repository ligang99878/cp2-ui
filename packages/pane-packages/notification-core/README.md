# @pane/notification-core

> 通知中心平台包，聚合邮件（Email）、短信（SMS）与异步队列（Queue）三大通知能力。

## 概述

`@pane/notification-core` 是平台核心层包，提供完整的通知基础设施：邮件模板渲染与发送（基于 Resend SDK）、短信验证码发送与校验（Strategy 模式：Aliyun / Console）、BullMQ 异步任务队列（含幂等性保障与 Bull-Board 监控面板）。业务域只需导入 `NotificationCoreModule` 即可获得全部三类能力。

核心设计原则：
- **模板驱动邮件**：基于 `@react-email` 组件渲染 + TEMPLATE_REGISTRY 注册表，模板名与 Props 编译期类型对齐
- **Strategy 模式短信**：SMS_PROVIDER 契约 + BaseSmsProvider Template Method，切换 Provider 不改业务代码
- **幂等队列保障**：QueueService + IdempotencyService（Redis SET NX EX），同一 idempotencyKey 不重复入队
- **开发降级**：未配置 RESEND_API_KEY 时邮件仅打印日志；SMS_PROVIDER=console 时验证码打日志

## 架构

```
┌───────────────────────────────────────────────────────────┐
│            NotificationCoreModule (聚合根模块)             │
│                                                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │ EmailModule  │  │  SmsModule   │  │   QueueModule    │ │
│  │              │  │  (全局 @Global)│  │   (BullMQ)       │ │
│  │ EmailService │  │              │  │                  │ │
│  │  ↓ render    │  │ SMS_PROVIDER │  │ QueueService     │ │
│  │  ↓ addJob    │  │  ↓ Strategy  │  │ IdempotencySvc   │ │
│  │  ↓ dispatch  │  │  aliyun/console│  │ 3 Processors    │ │
│  └──────────────┘  └──────────────┘  │ BullBoardModule  │ │
│                                      └──────────────────┘ │
│                                                           │
│  依赖前置（宿主应用必须提供）：                              │
│  ┌──────────────┐  ┌──────────────┐                       │
│  │ ConfigModule │  │ REDIS_CLIENT │  ← ioredis 实例       │
│  │ (全局)       │  │ (iam-core 定义)│                      │
│  └──────────────┘  └──────────────┘                       │
└───────────────────────────────────────────────────────────┘
```

**邮件发送流程：**

1. 业务侧调用 `EmailService.sendTemplate(options)` → 渲染模板 → 得到 HTML + 主题
2. 提交 Job 到 `email-queue`（含幂等键校验） → `QueueService.addJob()`
3. `EmailProcessor` 异步消费 Job → 调用 `EmailService.dispatch()` → Resend SDK 发送

**短信验证码流程：**

1. 业务侧调用 `sms.sendCode(phone)` → BaseSmsProvider 频率检查 → 生成验证码 → dispatch
2. Redis 缓存验证码（TTL=300s）+ 频率锁（TTL=60s）
3. 业务侧调用 `sms.verify(phone, code)` → Redis 校验 + 错误计数（5 次锁定）

## 快速接入

### 安装与配置

```typescript
// 1. 宿主应用 AppModule 中导入 NotificationCoreModule + 提供 REDIS_CLIENT
import { NotificationCoreModule, REDIS_CLIENT } from '@pane/notification-core';
import { Module } from '@nestjs/common';
import Redis from 'ioredis';

// RedisModule 提供 REDIS_CLIENT（与 iam-core 共用同一 Symbol）
const redisProvider = {
  provide: REDIS_CLIENT,
  useFactory: () => new Redis(process.env.REDIS_URL || 'redis://localhost:6379'),
};

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),  // 全局 ConfigService
    NotificationCoreModule,                     // 聚合 Email + SMS + Queue
  ],
  providers: [redisProvider],
  exports: [REDIS_CLIENT],
})
export class AppModule {}
```

### 环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `RESEND_API_KEY` | 生产必填 | Resend API Key；缺省时邮件进入开发降级模式（仅打印日志） |
| `EMAIL_FROM` | 可选 | 默认发件人地址；缺省时使用 `Pane MDM <noreply@pane.local>` |
| `SMS_PROVIDER` | 可选 | 短信 Provider 选择：`aliyun`（生产）或 `console`（开发）；缺省为 `console` |
| `ALIYUN_ACCESS_KEY_ID` | aliyun 必填 | 阿里云 AccessKey ID |
| `ALIYUN_ACCESS_KEY_SECRET` | aliyun 必填 | 阿里云 AccessKey Secret |
| `ALIYUN_SMS_SIGN_NAME` | aliyun 必填 | 阿里云短信签名 |
| `ALIYUN_SMS_TEMPLATE_CODE` | aliyun 必填 | 阿里云短信模板编码 |
| `REDIS_URL` | 必填 | Redis 连接地址 |

### 最小使用示例

```typescript
// 业务域发送邮件
import { EmailService, EMAIL_TEMPLATES } from '@pane/notification-core';
import { Inject, Injectable } from '@nestjs/common';

@Injectable()
export class UserNotificationService {
  constructor(private readonly emailService: EmailService) {}

  async sendPasswordResetEmail(tenantId: string, userEmail: string, resetToken: string) {
    const jobId = await this.emailService.sendTemplate({
      tenantId,
      to: userEmail,
      template: EMAIL_TEMPLATES.PASSWORD_RESET,
      data: { resetToken, userEmail },
      idempotencyKey: `pw-reset:${userEmail}:${resetToken}`,
    });
    // jobId = BullMQ Job ID（幂等重复时返回 null）
    return jobId;
  }
}

// 业务域发送短信验证码
import { SMS_PROVIDER, SmsProvider } from '@pane/notification-core';  // 实际从 @pane/iam-core 导入
import { Inject, Injectable } from '@nestjs/common';

@Injectable()
export class AuthService {
  constructor(@Inject(SMS_PROVIDER) private readonly sms: SmsProvider) {}

  async sendVerificationCode(phone: string) {
    return this.sms.sendCode(phone);  // { message: '验证码已发送' }
  }

  async verifyCode(phone: string, code: string) {
    await this.sms.verify(phone, code);  // 通过则无返回值，失败抛 BadRequestException
  }
}
```

## API 参考

### EmailService

邮件平台门面服务，注入方式：

```typescript
import { EmailService } from '@pane/notification-core';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `sendTemplate` | `<T extends TemplateName>(options: SendTemplateOptions<T>) => Promise<string \| null>` | 发送模板邮件主入口。渲染 → 入队 → 返回 Job ID；幂等重复时返回 null |
| `renderTemplate` | `<T>(options) => Promise<RenderedEmail>` | 渲染模板（公开方法，便于测试/预览） |
| `dispatch` | `(payload) => Promise<void>` | 真实发送（由 EmailProcessor 调用）；开发降级时仅打印日志 |
| `isDegraded` | `getter: boolean` | 是否处于降级模式（未配置 RESEND_API_KEY） |

#### SendTemplateOptions

```typescript
interface SendTemplateOptions<T extends TemplateName> {
  tenantId: string;             // 多租户隔离标识（必填）
  to: string;                   // 收件人邮箱
  template: T;                  // 模板名（password-reset / account-verification / approval-reminder）
  data: TemplatePropsMap[T];    // 模板 Props（编译期类型与 template 严格对齐）
  idempotencyKey?: string;      // 幂等键（缺省时自动生成 UUID）
  userId?: string;              // 操作人 ID（审计用）
  subjectOverride?: string;     // 自定义主题（覆盖模板默认）
}
```

#### RenderedEmail

```typescript
interface RenderedEmail {
  to: string;
  subject: string;
  html: string;   // 完整 HTML（react-email 内联样式处理）
  text: string;   // 纯文本回退
}
```

### 内置邮件模板

| 模板名 | Props 类型 | 说明 |
|--------|-----------|------|
| `password-reset` | `PasswordResetEmailProps` | 密码重置邮件 |
| `account-verification` | `AccountVerificationEmailProps` | 账号验证邮件 |
| `approval-reminder` | `ApprovalReminderEmailProps` | 审批提醒邮件 |

**TEMPLATE_REGISTRY 结构：**

```typescript
const TEMPLATE_REGISTRY: {
  [K in TemplateName]: {
    render: (props: TemplatePropsMap[K]) => React.ReactElement;
    subject: (props: TemplatePropsMap[K]) => string;
  };
};
```

新增模板必须：
1. 在 `EMAIL_TEMPLATES` 常量中添加枚举值
2. 在 `TemplatePropsMap` 中扩展类型映射
3. 在 `TEMPLATE_REGISTRY` 中注册组件 + 主题生成器

### SMS Provider

短信发送契约，DI Token 实际定义在 `@pane/iam-core`：

```typescript
import { SMS_PROVIDER, SmsProvider } from '@pane/iam-core';
// 或从 notification-core 的 re-export shim 引入
import { SMS_PROVIDER, SmsProvider } from '@pane/notification-core';
```

**SmsProvider 接口：**

```typescript
interface SmsProvider {
  sendCode(phone: string): Promise<{ message: string }>;
  verify(phone: string, code: string): Promise<void>;
}
```

**BaseSmsProvider 抽象基类（Template Method 模式）：**

| 方法 | 签名 | 说明 |
|------|------|------|
| `sendCode` | `(phone: string) => Promise<{ message: string }>` | 发送验证码：频率限制 → 生成 → dispatch → Redis 缓存 |
| `verify` | `(phone: string, code: string) => Promise<void>` | 校验验证码：错误计数累积，5 次锁定，通过后销毁 |

**行为契约（与 Provider 实现无关）：**

| 约束 | 参数 |
|------|------|
| 同一手机号发送间隔 | 60 秒（rate key TTL） |
| 验证码有效期 | 5 分钟（code key TTL=300s） |
| 最大验证尝试次数 | 5 次（超过后需重新获取） |
| 验证通过后 | 立即销毁缓存 |

**Provider 实现：**

| Provider | 环境 | 说明 |
|----------|------|------|
| `AliyunSmsProvider` | 生产 | 调阿里云 Dysmsapi，必需 5 个环境变量 |
| `ConsoleSmsProvider` | 开发 | 验证码打到 Logger，Redis 流程与生产一致 |

### QueueService

队列操作抽象服务，注入方式：

```typescript
import { QueueService } from '@pane/notification-core';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `addJob` | `<T extends BaseJobData>(queueName, jobName, data, schema?, options?) => Promise<string \| null>` | 提交 Job（含 Zod 校验 + 幂等预检查）；幂等重复时返回 null |
| `getDeadLetterJobs` | `(queueName, start?, end?) => Promise<Job[]>` | 获取 DLQ 中的失败 Job 列表 |
| `retryFailedJob` | `(queueName, jobId) => Promise<void>` | 重试 DLQ 中的单个 Job（释放幂等锁后 retry） |
| `getRegisteredQueues` | `() => string[]` | 获取所有已注册队列名称 |

### IdempotencyService

幂等性保障服务（Redis SET NX EX），注入方式：

```typescript
import { IdempotencyService } from '@pane/notification-core';
```

| 方法 | 签名 | 说明 |
|------|------|------|
| `checkAndLock` | `(key: string, ttlSeconds: number) => Promise<boolean>` | 检查并加锁；true=首次执行，false=重复跳过 |
| `release` | `(key: string) => Promise<void>` | 释放幂等锁（用于重试场景） |

Redis key 格式：`queue:idempotency:{key}`

### 队列名称

```typescript
const QUEUE_NAMES = {
  EMAIL: 'email-queue',
  EXPORT: 'export-queue',
  SYNC: 'sync-queue',
  PAYMENT_COMPLETION: 'payment-completion',
} as const;
```

### Job Data 类型

#### BaseJobData（所有 Job 必须继承）

```typescript
interface BaseJobData {
  tenantId: string;          // 多租户隔离标识（必填）
  idempotencyKey: string;    // 幂等性保证 Key（必填）
  userId?: string;           // 操作人 ID（可选）
  createdAt: string;         // ISO 8601 格式（必填）
}
```

#### EmailJobData

```typescript
interface EmailJobData extends BaseJobData {
  to: string;      // 收件人邮箱
  subject: string; // 主题
  body: string;    // HTML 正文
}
```

#### ExportJobData

```typescript
interface ExportJobData extends BaseJobData {
  exportType: string;                    // 导出类型
  filters: Record<string, unknown>;      // 过滤条件
}
```

#### SyncJobData

```typescript
interface SyncJobData extends BaseJobData {
  targetSystem: string;                  // 目标系统
  payload: Record<string, unknown>;      // 同步数据
}
```

### @QueueJob 装饰器

标记 Processor 方法所关联的队列名和 Job 名：

```typescript
import { QueueJob, QUEUE_NAMES } from '@pane/notification-core';

@QueueJob(QUEUE_NAMES.EMAIL, 'send-welcome')
async processWelcome(job: Job<EmailJobData>) { ... }
```

### BaseJobProcessor

所有 Processor 的基类，提供统一的日志 + 错误处理框架。子类实现 `process(job)` 方法即可。

## 跨域契约

### SMS_PROVIDER

短信 Provider 契约，DI Token 定义在 `@pane/iam-core`（notification-core 为 re-export shim）：

```typescript
// 正确导入方式（保证 Symbol identity 一致）
import { SMS_PROVIDER, SmsProvider } from '@pane/iam-core';
```

**接口定义：**

```typescript
interface SmsProvider {
  sendCode(phone: string): Promise<{ message: string }>;
  verify(phone: string, code: string): Promise<void>;
}
```

**notification-core 提供的 Provider 实现：**

- `AliyunSmsProvider`（生产）：`SMS_PROVIDER=aliyun` 时由 SmsModule 的 useFactory 选择
- `ConsoleSmsProvider`（开发）：`SMS_PROVIDER=console` 或缺省时选择

**业务域使用：**

```typescript
import { SMS_PROVIDER, SmsProvider } from '@pane/iam-core';
import { Inject, Injectable } from '@nestjs/common';

@Injectable()
export class AuthService {
  constructor(@Inject(SMS_PROVIDER) private readonly sms: SmsProvider) {}
  // sms.sendCode / sms.verify —— 切换 Provider 不改业务代码
}
```

### REDIS_CLIENT

Redis 客户端 DI Token，定义在 `@pane/iam-core`（notification-core 为 re-export shim）：

```typescript
import { REDIS_CLIENT } from '@pane/notification-core';  // re-export from @pane/iam-core

// 宿主应用 RedisModule 提供 ioredis 实例
const redisProvider = {
  provide: REDIS_CLIENT,
  useFactory: () => new Redis(process.env.REDIS_URL),
};
```

**消费方：** QueueModule（BullMQ 连接）、IdempotencyService、AliyunSmsProvider / ConsoleSmsProvider、iam-core 的 TokenCache / LoginThrottle 等。

### EMAIL_PROVIDER

邮件渠道注入令牌（预留扩展点，当前内部使用 Resend SDK）：

```typescript
export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');
```

## 配置项

### BullMQ 默认 Job Options

```typescript
{
  attempts: 3,                                    // 重试次数
  backoff: { type: 'exponential', delay: 3000 },  // 指数退避，起始 3 秒
  removeOnComplete: { count: 1000 },              // 保留最近 1000 条完成记录
  removeOnFail: false,                            // 失败 Job 保留（便于 DLQ 查看）
}
```

### Bull-Board

开发环境下自动启用 Bull-Board 监控面板，提供各队列的 Job 状态可视化。

### IdempotencyService 默认 TTL

Job 提交幂等锁默认 24 小时（86400 秒）。过期后允许重新提交同一 idempotencyKey。

## 常见问题

### Q1：RESEND_API_KEY 未配置时邮件会怎样？

进入开发降级模式：`EmailService.dispatch()` 不调 Resend API，仅以 WARN 级别日志输出完整邮件 HTML 及收件人。`isDegraded` getter 返回 true。本地开发无需真实发送邮件即可调试模板渲染。

### Q2：SMS_PROVIDER=console 时验证码流程与生产有何区别？

仅 `dispatch()` 方法不同（验证码打到日志而非真实发送）。Redis 流程完全一致：频率限制、TTL、5 次错误锁定。因此本地开发依然需要 Redis。切换 Provider 时业务代码无需改动。

### Q3：幂等性如何保障？

`QueueService.addJob()` 提交前调用 `IdempotencyService.checkAndLock()`：Redis SET NX EX 确保同一 idempotencyKey 24 小时内只入队一次。重复提交返回 null。DLQ 重试时先 `release()` 释放旧锁再 retry。

### Q4：如何新增邮件模板？

1. 在 `email.constants.ts` 的 `EMAIL_TEMPLATES` 中添加枚举值
2. 在 `templates/` 目录创建新模板组件（React Email）+ 主题生成器
3. 在 `TemplatePropsMap` 中扩展类型映射
4. 在 `TEMPLATE_REGISTRY` 中注册 render + subject

业务侧调用 `emailService.sendTemplate({ template: 'new-template', data: ... })` 即可。

### Q5：如何自定义队列 Processor？

继承 `BaseJobProcessor`，实现 `process(job)` 方法，使用 `@QueueJob` 装饰器标记队列名和 Job 名，然后在 `QueueModule` 的 providers 中注册即可。

### Q6：REDIS_CLIENT 为什么从 @pane/iam-core 导入？

iam-core 是 SMS/Redis 的主要消费方（TokenCache、LoginThrottle、UsersService），且不依赖 notification-core。为了保证跨包 Symbol identity 一致，统一以 iam-core 为 canonical 定义点。notification-core 的 `REDIS_CLIENT` 和 `SMS_PROVIDER` 都是 re-export shim。

### Q7：邮件发送失败如何重试？

BullMQ 自动执行指数退避重试（3 次，起始 3 秒）。超过 attempts 后 Job 进入 DLQ（failed 状态）。可通过 `QueueService.getDeadLetterJobs()` 查看失败 Job，调用 `retryFailedJob()` 手动重试。