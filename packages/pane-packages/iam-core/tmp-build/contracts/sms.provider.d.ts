/**
 * SMS Provider Contract（IAM 域消费）
 *
 * 定义平台层向 IAM 等业务域暴露的短信能力契约。
 * 实现位于 apps/server/src/platform/sms/，本文件仅声明 token 与接口。
 *
 * 注意：本契约 Symbol 之所以归属于 @pane/iam-core，是因为 IAM 是当前唯一的消费方；
 * 当前阶段以「跨包共享 Symbol（Symbol identity）」最小修复策略落地，
 * apps/server/src/contracts/sms.provider.ts 已改为 re-export shim（重新导出转发层）。
 * 后续如有新增消费域，应抽出独立 @pane/cross-domain-contracts 包。
 */
export declare const SMS_PROVIDER: unique symbol;
export interface SmsProvider {
    /**
     * 发送短信验证码
     */
    sendCode(phone: string): Promise<{
        message: string;
    }>;
    /**
     * 校验验证码
     */
    verify(phone: string, code: string): Promise<void>;
}
//# sourceMappingURL=sms.provider.d.ts.map