/**
 * useFinanceQueries — Finance 智能账单模块的 React Query hooks
 *
 * 封装伙伴账户（PartnerAccount）、操作流水（AccountOperation）、
 * 收付款、应收/应付账单及往来台账的数据获取和变更操作。
 * 组件层通过这些 hooks 访问 Server State。
 */

import { useQuery, useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import type {
  PartnerAccount,
  PartnerAccountsListParams,
  AccountOperationsParams,
  AccountOperation,
  AdjustBalancePayload,
  CreditRevokePayload,
  RefundPayload,
  GetOrCreateAccountPayload,
  AccountStatistics,
  PaymentListParams,
  CreatePaymentPayload,
} from './finance-types';
import { queryKeys } from './query-keys';

import { extractPaginatedData } from '@/api/api-utils';
import { apiClient } from '@/api-client';
import * as accountMock from '@/mocks/partner-account-mock';

export * from './finance-types';

// ── Account Query Hooks ────────────────────────────────────────────

/** 伙伴账户分页列表 */
export function usePartnerAccountsListQuery(params: PartnerAccountsListParams = {}) {
  return useQuery({
    queryKey: queryKeys.financeAccounts.list(params as Record<string, unknown>),
    queryFn: async () => {
      try {
        const res = await apiClient.get('/finance/accounts', { params });
        return extractPaginatedData<PartnerAccount>(res);
      } catch {
        // 后端不可用时，回退到前端模拟数据
        const allData = accountMock.loadAll();
        return {
          data: allData,
          total: allData.length,
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
        };
      }
    },
    staleTime: 30_000,
    throwOnError: false,
  });
}

/** 账户操作流水分页列表 */
export function useAccountOperationsQuery(accountId: string, params: AccountOperationsParams = {}) {
  return useQuery({
    queryKey: queryKeys.financeAccounts.operations(accountId, params as Record<string, unknown>),
    queryFn: async () => {
      const res = await apiClient.get(`/finance/accounts/${accountId}/operations`, { params });
      return extractPaginatedData<AccountOperation>(res);
    },
    enabled: !!accountId,
    staleTime: 30_000,
    throwOnError: false,
  });
}

/** 伙伴账户统计概览 */
export function useAccountStatisticsQuery(): UseQueryResult<AccountStatistics> {
  return useQuery({
    queryKey: queryKeys.financeAccounts.statistics(),
    queryFn: async () => {
      try {
        const res = await apiClient.get('/finance/accounts/statistics');
        return (res.data?.data ?? res.data) as AccountStatistics;
      } catch {
        // 后端不可用时，回退到前端模拟数据
        return accountMock.getStatistics();
      }
    },
    staleTime: 60_000,
    // 统计卡片为辅助信息，后端 5xx 时静默隐藏，不抛异常给 Error Boundary
    throwOnError: false,
  });
}

// ── Account Mutation Hooks ─────────────────────────────────────────

/** 调整余额 */
export function useAdjustBalanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ accountId, ...body }: AdjustBalancePayload) => {
      const res = await apiClient.post(`/finance/accounts/${accountId}/adjust`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 信用扣减 */
export function useCreditRevokeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ accountId, ...body }: CreditRevokePayload) => {
      const res = await apiClient.post(`/finance/accounts/${accountId}/credit-revoke`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 退款 */
export function useRefundMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ accountId, ...body }: RefundPayload) => {
      const res = await apiClient.post(`/finance/accounts/${accountId}/refund`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 导出伙伴账户数据（根据当前筛选条件获取全量数据） */
export function useExportPartnerAccountsMutation() {
  return useMutation({
    mutationFn: async (params: Record<string, unknown>) => {
      const res = await apiClient.get('/finance/accounts', {
        params: { ...params, page: 1, pageSize: 10000 },
      });
      const body = res.data as { data?: Record<string, unknown>[] } | undefined;
      return Array.isArray(body?.data) ? body!.data : [];
    },
  });
}

/** 获取或创建账户 */
export function useGetOrCreateAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ partnerId, ...body }: GetOrCreateAccountPayload) => {
      const res = await apiClient.post(`/finance/accounts/${partnerId}`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 更新账户状态 */
export function useUpdateAccountStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ accountId, ...body }: { accountId: string; status: string; reason?: string }) => {
      const res = await apiClient.patch(`/finance/accounts/${accountId}/status`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

// ── Payment Query Hooks ────────────────────────────────────────────

/** 收付款列表 */
export function usePaymentsListQuery(params: PaymentListParams = {}) {
  return useQuery({
    queryKey: queryKeys.financePayments.list(params as Record<string, unknown>),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== '') {
          searchParams.set(key, String(value));
        }
      });
      const res = await apiClient.get(`/finance/payments?${searchParams.toString()}`);
      return res.data;
    },
    staleTime: 30_000,
  });
}

/** 收付款详情 */
export function usePaymentDetailQuery(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.financePayments.detail(id ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(`/finance/payments/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

// ── Payment Mutation Hooks ─────────────────────────────────────────

/** 创建收付款 */
export function useCreatePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreatePaymentPayload) => {
      const res = await apiClient.post('/finance/payments', data);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financePayments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 确认收付款 */
export function useConfirmPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, confirmedBy }: { id: string; confirmedBy?: string }) => {
      const res = await apiClient.post(`/finance/payments/${id}/confirm`, { confirmedBy });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financePayments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

/** 取消收付款 */
export function useCancelPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, cancelReason }: { id: string; cancelReason?: string }) => {
      const res = await apiClient.post(`/finance/payments/${id}/cancel`, { cancelReason });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.financePayments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financeAccounts.all });
    },
  });
}

// ── Account View Hooks (Receivables / Payables / Details) ──────────

/** 应收账户列表（含pending统计） */
export function useReceivableAccountsQuery(params?: { page?: number; pageSize?: number; search?: string }) {
  return useQuery({
    queryKey: queryKeys.financeAccounts.receivables(params as Record<string, unknown> | undefined),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== '') {
            searchParams.set(key, String(value));
          }
        });
      }
      const res = await apiClient.get(`/finance/accounts/receivables?${searchParams.toString()}`);
      return res.data;
    },
    staleTime: 30_000,
  });
}

/** 应付账户列表（含pending统计） */
export function usePayableAccountsQuery(params?: { page?: number; pageSize?: number; search?: string }) {
  return useQuery({
    queryKey: queryKeys.financeAccounts.payables(params as Record<string, unknown> | undefined),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== '') {
            searchParams.set(key, String(value));
          }
        });
      }
      const res = await apiClient.get(`/finance/accounts/payables?${searchParams.toString()}`);
      return res.data;
    },
    staleTime: 30_000,
  });
}

/** 账户明细（含payments + operations） */
export function useAccountDetailsQuery(accountId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.financeAccounts.details(accountId ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(`/finance/accounts/${accountId}/details`);
      return res.data;
    },
    enabled: !!accountId,
  });
}

// ── Receivable Bill Mutation Hooks ─────────────────────────────────

/** 出账（发行应收账单） */
export function useIssueBillMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [key: string]: unknown }) => {
      const res = await apiClient.post(`/finance/receivable-bills/${id}/issue`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['receivableBills'] });
    },
  });
}

/** 标记已付（应收账单） */
export function useMarkPaidMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [key: string]: unknown }) => {
      const res = await apiClient.post(`/finance/receivable-bills/${id}/mark-paid`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['receivableBills'] });
    },
  });
}

/** 冲红行（应收账单） */
export function useReversalLineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [key: string]: unknown }) => {
      const res = await apiClient.post(`/finance/receivable-bills/${id}/reversal-line`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['receivableBills'] });
    },
  });
}

/** 批量出账生成（应收账单） */
export function useGenerateReceivableBillsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await apiClient.post('/finance/receivable-bills/generate', body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['receivableBills'] });
    },
  });
}

// ── Payable Bill Mutation Hooks ────────────────────────────────────

/** 确认账单（应付账单） */
export function useConfirmPayableBillMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [key: string]: unknown }) => {
      const res = await apiClient.post(`/finance/payable-bills/${id}/confirm`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payableBills'] });
    },
  });
}

/** 标记/取消坏账（应付账单） */
export function useMarkBadDebtMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [key: string]: unknown }) => {
      const res = await apiClient.post(`/finance/payable-bills/${id}/bad-debt`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payableBills'] });
    },
  });
}

/** 付款核销（应付账单） */
export function useApplyPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await apiClient.post('/finance/payable-bills/payment', body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payableBills'] });
    },
  });
}

/** 生成月度账单（应付账单） */
export function useGeneratePayableBillsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await apiClient.post('/finance/payable-bills/generate', body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payableBills'] });
    },
  });
}

// ── Partner Ledger Mutation Hooks ──────────────────────────────────

/** 导出往来台账 */
export function useExportPartnerLedgersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await apiClient.post('/finance/partner-ledgers/export-download', body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['partnerLedgers'] });
    },
  });
}

/** 批量删除往来台账 */
export function useBatchDeleteLedgersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await apiClient.post('/finance/partner-ledgers/batch-delete', body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['partnerLedgers'] });
    },
  });
}
