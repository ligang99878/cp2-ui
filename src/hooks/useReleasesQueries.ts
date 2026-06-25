/**
 * useReleasesQueries — 灰度发布运维 React Query hooks
 * Releases / Canary Ops React Query hooks.
 *
 * 封装平台运维域 3 类资源的 CRUD + 生命周期操作：
 *  - 金丝雀策略（CanaryStrategy）
 *  - 部署历史（DeploymentHistory）
 *  - 功能开关（FeatureFlag）
 *
 * Backend route prefix:
 *  - /mdm/ops/canary-strategies(/:id/{start|pause|resume|promote|rollback})
 *  - /mdm/ops/canary-strategies/templates
 *  - /mdm/ops/deployments
 *  - /mdm/ops/feature-flags
 *
 * 前端 apiClient.baseURL = '/mdm'，故下方所有 path 直接以 /ops/... 开头即可。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { extractApiList, extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

/** 金丝雀策略状态 / Canary strategy status */
export type CanaryStrategyStatus =
  | 'pending'
  | 'progressing'
  | 'paused'
  | 'succeeded'
  | 'failed'
  | 'rolled_back';

/** 步骤通配符：终态全量 / "ALL" wildcard for final full rollout */
export const CANARY_STEP_TENANT_ALL = 'ALL' as const;

/** 单个推进步骤 / Single progression step */
export interface CanaryStep {
  /** 目标租户 ID 列表，或字符串 "ALL" 表示全量 / Tenant IDs or "ALL" wildcard */
  tenantIds: string[] | typeof CANARY_STEP_TENANT_ALL;
  /** 步骤稳定运行时长（秒）/ Step soak duration in seconds */
  durationSec: number;
}

/** 金丝雀策略主体 / Canary strategy entity */
export interface CanaryStrategy {
  id: string;
  name: string;
  component: string;
  version: string;
  status: CanaryStrategyStatus;
  steps: CanaryStep[];
  currentStep: number;
  errorRateMax: number;
  p95LatencyMaxMs: number;
  healthCheckUrl: string;
  checkIntervalSec: number;
  maxFailedChecks: number;
  autoPromote: boolean;
  autoRollback: boolean;
  notifyWebhook?: string | null;
  failedCheckCount: number;
  startedAt?: string | null;
  completedAt?: string | null;
  lastCheckedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 预设模板 / Built-in canary template */
export interface CanaryTemplate {
  key: string;
  name: string;
  description: string;
  steps: CanaryStep[];
  errorRateMax: number;
  p95LatencyMaxMs: number;
  maxFailedChecks: number;
}

/** 创建策略请求 / Create canary strategy payload */
export interface CreateCanaryStrategyPayload {
  name: string;
  component: string;
  version: string;
  healthCheckUrl: string;
  templateKey?: string;
  steps?: CanaryStep[];
  errorRateMax?: number;
  p95LatencyMaxMs?: number;
  checkIntervalSec?: number;
  maxFailedChecks?: number;
  autoPromote?: boolean;
  autoRollback?: boolean;
  notifyWebhook?: string;
}

/** 部署历史 / Deployment history record */
export interface DeploymentHistory {
  id: string;
  version: string;
  component: string;
  status: 'success' | 'failed' | 'rollback' | string;
  triggeredBy: string;
  startedAt: string;
  completedAt?: string | null;
  duration?: number | null;
  changeLog?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

/** 部署历史筛选 / Deployment history filter */
export interface DeploymentFilter {
  component?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/** 功能开关 / Feature flag entity */
export interface FeatureFlag {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  tenantWhitelist: string[];
  percentage: number;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/** 创建功能开关请求 / Create feature flag payload */
export interface CreateFeatureFlagPayload {
  key: string;
  name: string;
  description?: string;
  enabled?: boolean;
  tenantWhitelist?: string[];
  percentage?: number;
  metadata?: Record<string, unknown>;
}

/** 更新功能开关请求 / Update feature flag payload (omit immutable key) */
export type UpdateFeatureFlagPayload = Partial<Omit<CreateFeatureFlagPayload, 'key'>>;

// ── API endpoints ─────────────────────────────────────────────────

const RELEASES_API = {
  canaryStrategies: '/ops/canary-strategies',
  canaryTemplates: '/ops/canary-strategies/templates',
  deployments: '/ops/deployments',
  featureFlags: '/ops/feature-flags',
} as const;

// ── Query keys ────────────────────────────────────────────────────

/** 集中式 query key 工厂 / Centralized query key factory for releases domain */
export const releasesKeys = {
  all: ['releases'] as const,
  strategies: {
    all: ['releases', 'canary-strategies'] as const,
    list: (filter?: { status?: string; component?: string }) =>
      ['releases', 'canary-strategies', 'list', filter ?? {}] as const,
    detail: (id: string) => ['releases', 'canary-strategies', 'detail', id] as const,
    templates: () => ['releases', 'canary-strategies', 'templates'] as const,
  },
  deployments: {
    all: ['releases', 'deployments'] as const,
    list: (filter?: DeploymentFilter) =>
      ['releases', 'deployments', 'list', filter ?? {}] as const,
  },
  featureFlags: {
    all: ['releases', 'feature-flags'] as const,
    list: () => ['releases', 'feature-flags', 'list'] as const,
  },
} as const;

// ── Canary Strategies ─────────────────────────────────────────────

/** 查询金丝雀策略列表，支持按状态/组件筛选 / List canary strategies */
export function useCanaryStrategiesQuery(filter?: { status?: string; component?: string }) {
  return useQuery<CanaryStrategy[]>({
    queryKey: releasesKeys.strategies.list(filter),
    queryFn: async () => {
      const params: Record<string, unknown> = {};
      if (filter?.status) params.status = filter.status;
      if (filter?.component) params.component = filter.component;
      const res = await apiClient.get(RELEASES_API.canaryStrategies, { params });
      return extractApiList<CanaryStrategy>(res);
    },
    staleTime: 10_000,
  });
}

/** 查询金丝雀策略详情 / Get canary strategy detail */
export function useCanaryStrategyQuery(id: string | null | undefined) {
  return useQuery<CanaryStrategy>({
    queryKey: releasesKeys.strategies.detail(id ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(`${RELEASES_API.canaryStrategies}/${id}`);
      return extractApiData<CanaryStrategy>(res);
    },
    enabled: Boolean(id) && id !== 'new',
    staleTime: 5_000,
  });
}

/** 查询预设模板 / Get canary templates */
export function useCanaryTemplatesQuery() {
  return useQuery<CanaryTemplate[]>({
    queryKey: releasesKeys.strategies.templates(),
    queryFn: async () => {
      const res = await apiClient.get(RELEASES_API.canaryTemplates);
      return extractApiList<CanaryTemplate>(res);
    },
    staleTime: 5 * 60 * 1000, // 模板基本不变，缓存 5 分钟
  });
}

/** 创建金丝雀策略 / Create canary strategy */
export function useCreateCanaryStrategyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCanaryStrategyPayload) => {
      const res = await apiClient.post(RELEASES_API.canaryStrategies, payload);
      return extractApiData<CanaryStrategy>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.strategies.all });
    },
  });
}

/** 删除金丝雀策略 / Delete canary strategy */
export function useDeleteCanaryStrategyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${RELEASES_API.canaryStrategies}/${id}`);
      return id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.strategies.all });
    },
  });
}

/** 生命周期操作类型 / Canary lifecycle action */
export type CanaryAction = 'start' | 'pause' | 'resume' | 'promote' | 'rollback';

/** 触发策略生命周期操作 / Trigger canary lifecycle action */
export function useCanaryActionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: CanaryAction }) => {
      const res = await apiClient.post(`${RELEASES_API.canaryStrategies}/${id}/${action}`);
      return extractApiData<{ ok: true }>(res);
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.strategies.all });
      void queryClient.invalidateQueries({
        queryKey: releasesKeys.strategies.detail(variables.id),
      });
    },
  });
}

// ── Deployments ───────────────────────────────────────────────────

/** 部署历史响应载荷 / Deployment list response shape (server returns {items,total}) */
interface DeploymentListResponse {
  items: DeploymentHistory[];
  total: number;
}

/** 查询部署历史（带筛选/分页）/ List deployment history */
export function useDeploymentsQuery(filter?: DeploymentFilter) {
  return useQuery<DeploymentListResponse>({
    queryKey: releasesKeys.deployments.list(filter),
    queryFn: async () => {
      const params: Record<string, unknown> = {};
      if (filter?.component) params.component = filter.component;
      if (filter?.status) params.status = filter.status;
      if (filter?.from) params.from = filter.from;
      if (filter?.to) params.to = filter.to;
      if (filter?.page) params.page = filter.page;
      if (filter?.pageSize) params.pageSize = filter.pageSize;
      const res = await apiClient.get(RELEASES_API.deployments, { params });
      const data = extractApiData<DeploymentListResponse | DeploymentHistory[]>(res);
      // 兼容两种返回形态：{items,total} 或裸数组
      if (Array.isArray(data)) return { items: data, total: data.length };
      return { items: data.items ?? [], total: data.total ?? 0 };
    },
    staleTime: 15_000,
  });
}

// ── Feature Flags ─────────────────────────────────────────────────

/** 查询功能开关列表 / List feature flags */
export function useFeatureFlagsQuery() {
  return useQuery<FeatureFlag[]>({
    queryKey: releasesKeys.featureFlags.list(),
    queryFn: async () => {
      const res = await apiClient.get(RELEASES_API.featureFlags);
      return extractApiList<FeatureFlag>(res);
    },
    staleTime: 15_000,
  });
}

/** 创建功能开关 / Create feature flag */
export function useCreateFeatureFlagMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateFeatureFlagPayload) => {
      const res = await apiClient.post(RELEASES_API.featureFlags, payload);
      return extractApiData<FeatureFlag>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.featureFlags.all });
    },
  });
}

/** 更新功能开关 / Update feature flag */
export function useUpdateFeatureFlagMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateFeatureFlagPayload }) => {
      const res = await apiClient.put(`${RELEASES_API.featureFlags}/${id}`, data);
      return extractApiData<FeatureFlag>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.featureFlags.all });
    },
  });
}

/** 删除功能开关 / Delete feature flag */
export function useDeleteFeatureFlagMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${RELEASES_API.featureFlags}/${id}`);
      return id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: releasesKeys.featureFlags.all });
    },
  });
}
