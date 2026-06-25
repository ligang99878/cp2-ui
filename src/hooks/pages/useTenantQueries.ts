import { MDG_API } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { extractApiList, extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Shared types ──────────────────────────────────────────────

// Tenant row type
type TenantRow = { id?: string | number } & Record<string, unknown>;

// ── TenantSettings (shared by BusinessParams + FactoryInfo) ──

export function useTenantSettingsQuery(tenantCode: string, category: string) {
  return useQuery<Record<string, string>>({
    queryKey: queryKeys.tenantSetting.byCategory(tenantCode, category),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.tenantSettings.list(), {
        params: { tenantCode, category },
      });
      const list = extractApiList<{ key: string; value: unknown }>(res);
      const map: Record<string, string> = {};
      for (const item of list) {
        map[item.key] = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      }
      return map;
    },
    staleTime: 30_000,
  });
}

export function useSaveTenantSettingsMutation(tenantCode: string, category: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entries: { tenantCode: string; category: string; key: string; value: string }[]) => {
      await apiClient.put(MDG_API.tenantSettings.batch(), { items: entries });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenantSetting.byCategory(tenantCode, category) });
    },
    onError: (error) => { console.error(`保存${category}设置失败`, error); },
  });
}

// ── Skeleton Activation Acknowledgement（首次进入 MDM 骨架激活告知）──

/**
 * 租户首次进入 MDM 工作台时的骨架激活告知确认状态。
 *
 * 持久化于 TenantSetting 表，category=FEATURE_CONFIG，key=skeleton_activation_acknowledged。
 * 后端在租户创建（create tenant）时已写入 false；用户点击「我知道了」后置为 true。
 */
const SKELETON_ACK_KEY = 'skeleton_activation_acknowledged';
const SKELETON_ACK_CATEGORY = 'FEATURE_CONFIG';

export function useSkeletonAcknowledgementMutation(tenantCode: string | null | undefined) {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery<Record<string, string>>({
    queryKey: queryKeys.tenantSetting.byCategory(tenantCode, SKELETON_ACK_CATEGORY),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.tenantSettings.list(), {
        params: { tenantCode, category: SKELETON_ACK_CATEGORY },
      });
      const list = extractApiList<{ key: string; value: unknown }>(res);
      const map: Record<string, string> = {};
      for (const item of list) {
        map[item.key] = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      }
      return map;
    },
    enabled: !!tenantCode,
    staleTime: 30_000,
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async () => {
      if (!tenantCode) return;
      await apiClient.put(MDG_API.tenantSettings.batch(), {
        items: [
          {
            tenantCode,
            category: SKELETON_ACK_CATEGORY,
            key: SKELETON_ACK_KEY,
            value: true,
            description: '租户骨架初始化告知弹窗已确认',
          },
        ],
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.tenantSetting.byCategory(tenantCode, SKELETON_ACK_CATEGORY),
      });
    },
    onError: () => { /* TanStack Query mutation 错误由 UI 层 toast 处理 */ },
  });

  return {
    isAcknowledged: settingsQuery.data?.[SKELETON_ACK_KEY] === 'true',
    isLoading: settingsQuery.isLoading,
    acknowledge: acknowledgeMutation.mutate,
    isAcknowledging: acknowledgeMutation.isPending,
  };
}

// ── TenantDetailPage hooks ────────────────────────────────────

interface TenantDetail {
  id: string;
  code: string;
  name: string;
  status: string;
  ownerId: string | null;
  owner: { id: string; realName: string; phone: string; email: string | null } | null;
  iamOrgId: string | null;
  rejectReason: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  _count?: {
    subscriptions: number;
    settings: number;
  };
}

interface TenantSubscription {
  id: string;
  tenantCode: string;
  planName: string;
  status: string;
  startDate: string;
  endDate: string;
  maxUsers: number | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
}

export type { TenantDetail, TenantSubscription };

export function useTenantDetailQuery(id: string | undefined) {
  return useQuery<TenantDetail>({
    queryKey: queryKeys.tenant.detail(id),
    queryFn: async () => {
      if (!id) throw new Error('Tenant ID is required');
      const res = await apiClient.get(MDG_API.tenants.detail(id));
      return res.data;
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useTenantSubscriptionsByCodeQuery(tenantCode: string | null | undefined) {
  return useQuery<TenantSubscription[]>({
    queryKey: queryKeys.tenantSubscription.byTenant(tenantCode),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.tenantSubscriptions.list(), {
        params: { tenantCode },
      });
      return extractApiList<TenantSubscription>(res);
    },
    enabled: !!tenantCode,
    staleTime: 30_000,
  });
}

export function useApproveTenantMutation(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!id) throw new Error('Tenant ID is required');
      return apiClient.post(MDG_API.tenants.approve(id));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.all });
    },
    onError: (error) => { console.error('审批失败', error); },
  });
}

export function useRejectTenantMutation(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => {
      if (!id) throw new Error('Tenant ID is required');
      return apiClient.post(MDG_API.tenants.reject(id), { rejectReason: reason });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.all });
    },
    onError: (error) => { console.error('驳回失败', error); },
  });
}

export function useSuspendTenantMutation(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!id) throw new Error('Tenant ID is required');
      return apiClient.post(MDG_API.tenants.suspend(id));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.all });
    },
    onError: (error) => { console.error('停用失败', error); },
  });
}

export function useResetTenantPasswordMutation(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pwd: string) => {
      if (!id) throw new Error('Tenant ID is required');
      return apiClient.post(MDG_API.tenants.resetPassword(id), { newPassword: pwd });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.detail(id) });
    },
    onError: (error) => { console.error('密码修改失败', error); },
  });
}

// ── TenantItemsPage hooks ─────────────────────────────────────

export function useItemCategoriesTreeQuery() {
  return useQuery<TenantRow[]>({
    queryKey: queryKeys.itemCategory.tenantTree(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.itemCategories.list(), {
        params: { all: true, sortBy: 'sortOrder', sortOrder: 'asc' },
      });
      return extractApiData<TenantRow[]>(res);
    },
    staleTime: 30_000,
  });
}

export function useUpdateSubscriptionEndDateMutation(tenantCode: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ subId, endDate }: { subId: string; endDate: string }) => {
      await apiClient.patch(MDG_API.tenantSubscriptions.update(subId), { endDate });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenantSubscription.byTenant(tenantCode) });
    },
    onError: () => {},
  });
}

// ── TenantList (shared selector) ──────────────────────────────

export interface TenantOption {
  id: string;
  code: string;
  name: string;
}

export function useTenantListQuery() {
  return useQuery<TenantOption[]>({
    queryKey: queryKeys.tenant.list(),
    queryFn: async () => {
      const res = await apiClient.get('/tenants', {
        params: { all: true, status: 'ACTIVE' },
      });
      return extractApiList<TenantOption>(res);
    },
    staleTime: 30_000,
  });
}

/**
 * 获取全部租户（含待审批、已停用等所有状态），用于 IAM 统一工作台的组织导航树。
 */
export function useAllTenantsQuery() {
  return useQuery<TenantOption[]>({
    queryKey: queryKeys.tenant.allList(),
    queryFn: async () => {
      const res = await apiClient.get('/tenants', {
        params: { all: true },
      });
      return extractApiList<TenantOption>(res);
    },
    staleTime: 30_000,
  });
}

// ── TenantsPage (platform admin) hooks ───────────────────────────

export interface CreateTenantInput {
  name: string;
  adminPhone: string;
  adminRealName: string;
  verificationCode: string;
  code?: string;
  adminPassword?: string;
  adminUsername?: string;
}

/** 创建租户 */
export function useCreateTenantMutation() {
  return useMutation({
    mutationFn: (input: CreateTenantInput) => apiClient.post('/tenants', input),
  });
}

/** 发送注册验证码 */
export function useSendRegisterCodeMutation() {
  return useMutation({
    mutationFn: (phone: string) =>
      apiClient.post('/tenants/register/send-code', { phone }),
  });
}

/** 审批通过（平台级列表页用） */
export function useApproveTenantByIdMutation() {
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/tenants/${id}/approve`),
  });
}

/** 停用租户（平台级列表页用） */
export function useSuspendTenantByIdMutation() {
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/tenants/${id}/suspend`),
  });
}

/** 更新租户基本信息（平台级列表页用） */
export function useUpdateTenantByIdMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: {
      id: string;
      data: { name?: string; contactName?: string; contactPhone?: string; contactEmail?: string };
    }) => apiClient.put(MDG_API.tenants.update(id), data),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tenant.all });
    },
    onError: (error) => { console.error('更新租户失败', error); },
  });
}

