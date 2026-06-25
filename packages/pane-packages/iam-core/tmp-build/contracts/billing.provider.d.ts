/**
 * Billing Provider Contract（IAM 域消费）
 *
 * 定义 Billing 域向 IAM 等业务域暴露的订阅/计费/权益能力契约。
 *
 * 消费方：
 *   - IAM (TenantsService.autoInitialize) — 租户创建时启动默认 Plan / Reverse Trial
 *   - 任意需要按 entitlement 进行能力门禁的域（checkEntitlement / requireEntitlement）
 *
 * 注意：本 Symbol 暂归属于 @pane/iam-core 以匹配 IAM 的当前消费方位置；
 * apps/server/src/contracts/billing.provider.ts 已改为 re-export shim。
 *
 * 事务边界说明：模块化单体内所有域共享同一 Prisma client 与 schema，
 * 因此 BillingProvisionParams 允许 IAM 主事务通过 tx 字段把自己的 TransactionClient
 * 传入，确保「租户创建 + 订阅启动」原子性。
 */
import type { Prisma } from '@prisma/client';
export declare const BILLING_PROVIDER: unique symbol;
/** 套餐摘要（跨域只读暴露） */
export interface BillingPlanSummary {
    id: string;
    code: string;
    name: string;
    trialDays: number;
    isDefault: boolean;
}
/** 启动租户订阅参数 */
export interface BillingProvisionParams {
    /** 租户 ID（ULID） */
    tenantId: string;
    /** 套餐编码；未传则使用 isDefault=true 的套餐 */
    planCode?: string;
    /** 显式覆盖试用天数；未传则取 Plan.trialDays */
    trialDaysOverride?: number;
    /** 操作主体（用于事件审计：admin:{userId} / system / public-register） */
    actor: string;
    /**
     * 可选事务客户端：当调用方（如 IAM 创建租户主事务）需要把订阅启动并入同一事务时传入。
     * 不传则 Billing 域内部自行开启独立 $transaction（向后兼容）。
     */
    tx?: Prisma.TransactionClient;
}
/** 启动结果 */
export interface BillingProvisionResult {
    subscriptionId: string;
    planCode: string;
    status: string;
    trialEndsAt: Date | null;
    currentPeriodEnd: Date;
}
/** 调整到期日参数 */
export interface BillingAdjustExpiryParams {
    tenantId: string;
    /** 新的到期时间（取代 currentPeriodEnd / trialEndsAt） */
    newEndDate: Date;
    /** 原因（写入 SubscriptionEvent.payload） */
    reason?: string;
    /** 操作主体 */
    actor: string;
}
/** Entitlement 校验结果 */
export interface BillingEntitlementCheck {
    /** 当前是否允许使用该功能 */
    allowed: boolean;
    /** 数值上限（null = 无限制） */
    limit: number | null;
    /** 复杂限制（JSON） */
    limitJson?: unknown;
    /** 来源：subscription / plan / fallback-free */
    source: 'subscription' | 'fallback-free';
    /** 套餐 code */
    planCode: string;
}
/**
 * Billing 集成接口 —— 跨域消费方通过此接口调用计费域能力
 */
export interface BillingProvider {
    listPublicPlans(): Promise<BillingPlanSummary[]>;
    getDefaultPlan(): Promise<BillingPlanSummary | null>;
    provisionTenantSubscription(params: BillingProvisionParams): Promise<BillingProvisionResult>;
    adjustSubscriptionExpiry(params: BillingAdjustExpiryParams): Promise<BillingProvisionResult>;
    checkEntitlement(tenantId: string, featureKey: string): Promise<BillingEntitlementCheck>;
}
//# sourceMappingURL=billing.provider.d.ts.map