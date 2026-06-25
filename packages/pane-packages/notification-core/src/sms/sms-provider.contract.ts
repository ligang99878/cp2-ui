/**
 * SMS Provider Contract —— re-export shim 直接转发 @pane/iam-core。
 *
 * 历史背景：
 *   原 apps/server 单体阶段，此契约位于 apps/server/src/contracts/sms.provider.ts。
 *   Task #6 把 SMS 实现迁出到 @pane/notification-core 后，最初契约也下沉到本文件，
 *   但 IAM 是 SMS 的唯一消费方（AuthService / TenantsService / UsersService），
 *   契约 Symbol 归属消费方（@pane/iam-core）才能保证跨包 Symbol identity 一致。
 *
 *   因此本文件改为 re-export shim：notification-core 的 SmsModule 在 provide 时
 *   引用本文件 SMS_PROVIDER（实质转发到 @pane/iam-core 的 Symbol），
 *   IAM 域消费方从 @pane/iam-core 直接 @Inject 同一 Symbol，DI 容器即可解析。
 *
 * 业务侧（domains/*）通过 @Inject(SMS_PROVIDER) 消费 SmsProvider 接口，
 * 切换具体实现（aliyun / console）不需要业务代码改动。
 */

export { SMS_PROVIDER } from '@pane/iam-core';
export type { SmsProvider } from '@pane/iam-core';
