/**
 * finance-types — Finance 模块公共类型定义
 *
 * 包含伙伴账户、操作流水、收付款等类型和参数接口。
 */

// ── Account Types ──────────────────────────────────────────────────

export interface PartnerAccount {
  id: string;
  partnerId: string;
  partnerName: string;
  accountType: string; // CREDIT | SAVINGS
  balance: number;
  creditLimit: number | null;
  frozenAmount: number | null;
  availableBalance: number | null;
  currency: string; // CNY
  status: string; // ENABLED | DISABLED
  createdBy?: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface AccountOperation {
  id: string;
  accountId: string;
  operationType: string; // ADJUST | CREDIT_REVOKE | REFUND
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  idempotencyKey?: string;
  remark?: string;
  operatorId?: string;
  operatorName?: string;
  createdAt: string;
}

export interface PartnerAccountsListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  accountType?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface AccountOperationsParams {
  page?: number;
  pageSize?: number;
  operationType?: string;
  startDate?: string;
  endDate?: string;
}

export interface AdjustBalancePayload {
  accountId: string;
  amount: number;
  operationType: string;
  remark?: string;
  idempotencyKey: string;
  operatorId?: string;
  operatorName?: string;
}

export interface CreditRevokePayload {
  accountId: string;
  amount: number;
  operationType: string;
  remark?: string;
  idempotencyKey: string;
  operatorId?: string;
  operatorName?: string;
}

export interface RefundPayload {
  accountId: string;
  amount: number;
  operationType: string;
  remark?: string;
  idempotencyKey: string;
  operatorId?: string;
  operatorName?: string;
}

export interface GetOrCreateAccountPayload {
  partnerId: string;
  partnerName: string;
  accountType?: string;
}

export interface AccountStatistics {
  totalAccounts: number;
  totalCredit: number;
  totalSavings: number;
  activeAccounts: number;
  activeCredit: number;
  activeSavings: number;
  frozenCreditAmount: number;
  frozenSavingsAmount: number;
  savingsBalance: number;
  savingsBalance7DaysAgo: number;
  creditBalance: number;
  totalCreditLimit: number;
}

// ── Payment Types ──────────────────────────────────────────────────

export interface PaymentListParams {
  page?: number;
  pageSize?: number;
  paymentType?: 'RECEIPT' | 'DISBURSEMENT';
  status?: string;
  accountId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface CreatePaymentPayload {
  accountId: string;
  paymentType: 'RECEIPT' | 'DISBURSEMENT';
  amount: number;
  paymentMethod?: string;
  referenceNo?: string;
  paymentDate?: string;
  remark?: string;
  idempotencyKey?: string;
}
