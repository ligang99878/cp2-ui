// ── Types ─────────────────────────────────────────────────────────

export interface BillingEntitlement {
  id: string;
  planId: string;
  featureKey: string;
  limitInt: number | null;
  limitJson: unknown;
  enabled: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillingPrice {
  id: string;
  planId: string;
  currency: string;
  interval: 'week' | 'month' | 'half_year' | 'year' | 'lifetime';
  intervalCount: number;
  amountCent: number;
  taxIncluded?: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BillingPlan {
  id: string;
  code: string;
  name: string;
  nameI18n: Record<string, string> | null;
  description: string | null;
  isPublic: boolean;
  isDefault: boolean;
  trialDays: number;
  sortOrder: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  entitlements: BillingEntitlement[];
  prices: BillingPrice[];
}

export interface BillingPlanListResponse {
  data: BillingPlan[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface BillingSubscription {
  id: string;
  tenantId: string;
  planId: string;
  status: string;
  trialEndsAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  autoRenew: boolean;
  cancelAt: string | null;
  canceledAt: string | null;
  metadata: Record<string, unknown> | null;
  plan?: BillingPlan;
}

export interface BillingSubscriptionEvent {
  id: string;
  subscriptionId: string;
  eventType: string;
  payload: Record<string, unknown> | null;
  actor: string | null;
  occurredAt: string;
  createdAt: string;
}

// ── Query keys ────────────────────────────────────────────────────

export const billingKeys = {
  all: ['billing'] as const,
  plans: ['billing', 'plans'] as const,
  plansList: (params?: { isPublic?: boolean; status?: string; page?: number; pageSize?: number }) =>
    ['billing', 'plans', 'list', params ?? {}] as const,
  planDetail: (id: string | undefined) => ['billing', 'plans', 'detail', id ?? ''] as const,
  defaultPlan: ['billing', 'plans', 'default'] as const,
  pricesByPlan: (planId: string | undefined) =>
    ['billing', 'plans', planId ?? '', 'prices'] as const,
  subscriptions: ['billing', 'subscriptions'] as const,
  subscriptionsList: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    planId?: string;
    tenantId?: string;
    sortBy?: string;
    sortOrder?: string;
  }) => ['billing', 'subscriptions', 'list', params ?? {}] as const,
  subscriptionByTenant: (tenantId: string | undefined) =>
    ['billing', 'subscriptions', 'by-tenant', tenantId ?? ''] as const,
  subscriptionByTenantCode: (tenantCode: string | undefined) =>
    ['billing', 'subscriptions', 'by-tenant-code', tenantCode ?? ''] as const,
  subscriptionEvents: (subscriptionId: string | undefined) =>
    ['billing', 'subscriptions', subscriptionId ?? '', 'events'] as const,
};

export interface CreateBillingPlanInput {
  code: string;
  name: string;
  description?: string;
  isPublic?: boolean;
  isDefault?: boolean;
  trialDays?: number;
  sortOrder?: number;
  status?: string;
}

export interface UpdateBillingPlanInput {
  name?: string;
  description?: string;
  isPublic?: boolean;
  trialDays?: number;
  sortOrder?: number;
  status?: string;
}

export interface UpsertEntitlementInput {
  featureKey: string;
  limitInt?: number | null;
  enabled?: boolean;
  description?: string;
}

export interface BillingEventListResponse {
  data: BillingSubscriptionEvent[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface BillingSubscriptionTenantInfo {
  id: string;
  code: string;
  name: string;
}

export interface BillingSubscriptionListItem extends BillingSubscription {
  plan: BillingPlan;
  /** 后端 service 层手工 join（关联）的租户信息；跨域调用，允许为 null（存在孤儿订阅时） */
  tenant?: BillingSubscriptionTenantInfo | null;
}

export interface BillingSubscriptionListResponse {
  data: BillingSubscriptionListItem[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface BillingSubscriptionListParams {
  page?: number;
  pageSize?: number;
  status?: string;
  planId?: string;
  tenantId?: string;
  sortBy?: 'currentPeriodEnd' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateBillingPriceInput {
  currency?: string;
  interval: 'week' | 'month' | 'half_year' | 'year' | 'lifetime';
  intervalCount?: number;
  amountCent: number;
  taxIncluded?: boolean;
  isActive?: boolean;
}

export interface UpdateBillingPriceInput {
  currency?: string;
  interval?: 'week' | 'month' | 'half_year' | 'year' | 'lifetime';
  intervalCount?: number;
  amountCent?: number;
  taxIncluded?: boolean;
  isActive?: boolean;
}

/** 手动创建订阅请求参数 */
export interface CreateSubscriptionPayload {
  planCode: string;
  trialDaysOverride?: number;
  startDate?: string;
  endDate?: string;
  remark?: string;
}

/** 创建续费支付订单返回结果 */
export interface CreateRenewalOrderResult {
  orderId: string;
  /** 微信支付 code_url（前端用 QR 码渲染） */
  codeUrl: string;
  outTradeNo: string;
  /** ISO 字符串，订单超时时间 */
  expiresAt: string;
}

/** 支付订单状态 */
export type PaymentOrderStatus = 'pending' | 'paid' | 'canceled' | 'refunded';

/** 支付订单状态查询返回 */
export interface PaymentOrderStatusResult {
  status: PaymentOrderStatus;
  paidAt: string | null;
}
