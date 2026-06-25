import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type {
  BillingPlanListResponse,
  BillingPlan,
  BillingSubscription,
  BillingEventListResponse,
  BillingSubscriptionListResponse,
  BillingSubscriptionListParams,
  CreateRenewalOrderResult,
  PaymentOrderStatusResult,
  CreateBillingPlanInput,
  UpdateBillingPlanInput,
  UpsertEntitlementInput,
  BillingPrice,
  CreateBillingPriceInput,
  UpdateBillingPriceInput,
  CreateSubscriptionPayload,
} from './billing-types';
import { billingKeys } from './billing-types';

import { extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

export * from './billing-types';

// ── Plans ─────────────────────────────────────────────────────────

export function useBillingPlansQuery(params?: { isPublic?: boolean; status?: string }) {
  return useQuery<BillingPlanListResponse>({
    queryKey: billingKeys.plansList({ ...params, page: 1, pageSize: 100 }),
    queryFn: async () => {
      const res = await apiClient.get('/billing/plans', {
        params: { ...params, page: 1, pageSize: 100 },
      });
      return res.data as BillingPlanListResponse;
    },
    staleTime: 30_000,
  });
}

export function useBillingPlanDetailQuery(id: string | undefined) {
  return useQuery<BillingPlan>({
    queryKey: billingKeys.planDetail(id),
    queryFn: async () => {
      const res = await apiClient.get(`/billing/plans/${id}`);
      return extractApiData<BillingPlan>(res);
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useDefaultBillingPlanQuery() {
  return useQuery<BillingPlan | null>({
    queryKey: billingKeys.defaultPlan,
    queryFn: async () => {
      const res = await apiClient.get('/billing/plans/default');
      return extractApiData<BillingPlan | null>(res);
    },
    staleTime: 30_000,
  });
}

export function useCreateBillingPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateBillingPlanInput) => apiClient.post('/billing/plans', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('创建套餐失败', error); },
  });
}

export function useUpdateBillingPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateBillingPlanInput }) =>
      apiClient.put(`/billing/plans/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('更新套餐失败', error); },
  });
}

export function useMarkPlanAsDefaultMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/billing/plans/${id}/mark-default`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('设为默认套餐失败', error); },
  });
}

export function useUpsertEntitlementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, data }: { planId: string; data: UpsertEntitlementInput }) =>
      apiClient.patch(`/billing/plans/${planId}/entitlements`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('保存权益失败', error); },
  });
}

export function useDeleteEntitlementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, featureKey }: { planId: string; featureKey: string }) =>
      apiClient.delete(`/billing/plans/${planId}/entitlements/${featureKey}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('删除权益失败', error); },
  });
}

// ── Subscriptions (by tenant) ─────────────────────────────────────

export function useBillingSubscriptionByTenantQuery(tenantId: string | undefined) {
  return useQuery<BillingSubscription | null>({
    queryKey: billingKeys.subscriptionByTenant(tenantId),
    queryFn: async () => {
      const res = await apiClient.get(`/billing/subscriptions/by-tenant/${tenantId}`);
      return extractApiData<BillingSubscription | null>(res);
    },
    enabled: !!tenantId,
    staleTime: 30_000,
  });
}

export function useBillingSubscriptionByTenantCodeQuery(tenantCode: string | undefined) {
  return useQuery<BillingSubscription | null>({
    queryKey: billingKeys.subscriptionByTenantCode(tenantCode),
    queryFn: async () => {
      const res = await apiClient.get(`/billing/subscriptions/by-tenant-code/${tenantCode}`);
      return extractApiData<BillingSubscription | null>(res);
    },
    enabled: !!tenantCode,
    staleTime: 30_000,
  });
}

export function useBillingSubscriptionEventsQuery(subscriptionId: string | undefined) {
  return useQuery<BillingEventListResponse>({
    queryKey: billingKeys.subscriptionEvents(subscriptionId),
    queryFn: async () => {
      const res = await apiClient.get(`/billing/subscriptions/${subscriptionId}/events`, {
        params: { page: 1, pageSize: 50 },
      });
      return res.data as BillingEventListResponse;
    },
    enabled: !!subscriptionId,
    staleTime: 15_000,
  });
}

export function useAdjustSubscriptionExpiryMutation(tenantId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { newEndDate: string; reason?: string }) =>
      apiClient.post(`/billing/subscriptions/by-tenant/${tenantId}/adjust-expiry`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionByTenant(tenantId) });
    },
    onError: (error) => { console.error('调整到期日失败', error); },
  });
}

// ── Subscriptions (admin list) ────────────────────────────────────

export function useBillingSubscriptionsQuery(params?: BillingSubscriptionListParams) {
  return useQuery<BillingSubscriptionListResponse>({
    queryKey: billingKeys.subscriptionsList(params),
    queryFn: async () => {
      const res = await apiClient.get('/billing/subscriptions', { params });
      return res.data as BillingSubscriptionListResponse;
    },
    staleTime: 15_000,
  });
}

export function useCancelSubscriptionMutation(tenantId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { reason?: string }) =>
      apiClient.post(`/billing/subscriptions/by-tenant/${tenantId}/cancel`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptions });
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionByTenant(tenantId) });
    },
    onError: (error) => { console.error('取消订阅失败', error); },
  });
}

// ── Plans (archive) ───────────────────────────────────────────────

export function useArchivePlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/billing/plans/${id}/archive`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('归档套餐失败', error); },
  });
}

// 物理删除套餐
export function useDeletePlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/billing/plans/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
    onError: (error) => { console.error('删除套餐失败', error); },
  });
}

// ── Prices ────────────────────────────────────────────────────────

export function usePricesByPlanQuery(planId: string | undefined) {
  return useQuery<BillingPrice[]>({
    queryKey: billingKeys.pricesByPlan(planId),
    queryFn: async () => {
      const res = await apiClient.get(`/billing/plans/${planId}/prices`);
      return extractApiData<BillingPrice[]>(res);
    },
    enabled: !!planId,
    staleTime: 30_000,
  });
}

export function useCreatePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, data }: { planId: string; data: CreateBillingPriceInput }) =>
      apiClient.post(`/billing/plans/${planId}/prices`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: billingKeys.pricesByPlan(variables.planId) });
      queryClient.invalidateQueries({ queryKey: billingKeys.planDetail(variables.planId) });
    },
    onError: (error) => { console.error('创建价格失败', error); },
  });
}

export function useUpdatePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; planId?: string; data: UpdateBillingPriceInput }) =>
      apiClient.patch(`/billing/prices/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
      if (variables.planId) {
        queryClient.invalidateQueries({ queryKey: billingKeys.pricesByPlan(variables.planId) });
      }
    },
    onError: (error) => { console.error('更新价格失败', error); },
  });
}

export function useArchivePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string; planId?: string }) =>
      apiClient.delete(`/billing/prices/${id}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
      if (variables.planId) {
        queryClient.invalidateQueries({ queryKey: billingKeys.pricesByPlan(variables.planId) });
      }
    },
    onError: (error) => { console.error('归档价格失败', error); },
  });
}

export function useActivatePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string; planId?: string }) =>
      apiClient.post(`/billing/prices/${id}/activate`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: billingKeys.plans });
      if (variables.planId) {
        queryClient.invalidateQueries({ queryKey: billingKeys.pricesByPlan(variables.planId) });
      }
    },
    onError: (error) => { console.error('启用价格失败', error); },
  });
}

// ── Subscriptions (manual create) ─────────────────────────────────

export function useCreateSubscriptionMutation(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSubscriptionPayload) =>
      apiClient.post(`/billing/subscriptions/by-tenant/${tenantId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionByTenant(tenantId) });
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionsList() });
    },
  });
}

// ── Payments (renewal QR code) ────────────────────────────────────

export function useCreateRenewalOrderMutation() {
  return useMutation({
    mutationFn: async (params: { subscriptionId: string; priceId: string }) => {
      const res = await apiClient.post('/billing/payments/renew-order', params);
      return extractApiData<CreateRenewalOrderResult>(res);
    },
    onError: (error) => { console.error('创建续费支付订单失败', error); },
  });
}

/** 轮询支付订单状态（仅在 orderId 存在时启用） */
export function usePaymentOrderStatusQuery(orderId: string | null) {
  return useQuery<PaymentOrderStatusResult>({
    queryKey: ['billing', 'payment-order', orderId, 'status'],
    queryFn: async () => {
      const res = await apiClient.get(`/billing/payments/orders/${orderId}/status`);
      return extractApiData<PaymentOrderStatusResult>(res);
    },
    enabled: !!orderId,
    // 3 秒轮询，仅在 orderId 存在时
    refetchInterval: orderId ? 3000 : false,
  });
}
