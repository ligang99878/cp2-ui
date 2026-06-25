/**
 * useOaAdminQueries — OA 域管理后台 React Query hooks
 *
 * 封装 OA 审批模板和审批规则的 CRUD 操作。
 *
 * 后端路由（global prefix `mdm`）：
 *   /mdm/oa/templates  — 审批模板 CRUD
 *   /mdm/oa/rules      — 审批规则 CRUD
 *
 * 前端经 apiClient (baseURL `/mdm`) 调用。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { extractApiList, extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

export interface OaTemplate {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  formSchema?: Record<string, unknown> | null;
  workflowConfig?: Record<string, unknown> | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OaApprovalRule {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  conditions?: Record<string, unknown> | null;
  actions?: Record<string, unknown> | null;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── API 路径 ──────────────────────────────────────────────────────

const OA_ADMIN_API = {
  templates: '/oa/templates',
  rules: '/oa/rules',
} as const;

// ── Query Keys（本地定义，避免依赖尚未注册的全局 key）────────────

const OA_ADMIN_KEYS = {
  templates: {
    all: ['oa-admin', 'templates'] as const,
    list: () => ['oa-admin', 'templates', 'list'] as const,
  },
  rules: {
    all: ['oa-admin', 'rules'] as const,
    list: () => ['oa-admin', 'rules', 'list'] as const,
  },
};

// ── Templates Hooks ──────────────────────────────────────────────

/** 审批模板列表 */
export function useOaTemplatesQuery() {
  return useQuery<OaTemplate[]>({
    queryKey: OA_ADMIN_KEYS.templates.list(),
    queryFn: async () => {
      const res = await apiClient.get(OA_ADMIN_API.templates);
      return extractApiList<OaTemplate>(res);
    },
    staleTime: 10_000,
  });
}

/** 创建审批模板 */
export function useCreateOaTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<OaTemplate>) => {
      const res = await apiClient.post(OA_ADMIN_API.templates, data);
      return extractApiData<OaTemplate>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OA_ADMIN_KEYS.templates.all });
    },
  });
}

/** 删除审批模板 */
export function useDeleteOaTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${OA_ADMIN_API.templates}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OA_ADMIN_KEYS.templates.all });
    },
  });
}

// ── Rules Hooks ──────────────────────────────────────────────────

/** 审批规则列表 */
export function useOaRulesQuery() {
  return useQuery<OaApprovalRule[]>({
    queryKey: OA_ADMIN_KEYS.rules.list(),
    queryFn: async () => {
      const res = await apiClient.get(OA_ADMIN_API.rules);
      return extractApiList<OaApprovalRule>(res);
    },
    staleTime: 10_000,
  });
}

/** 创建审批规则 */
export function useCreateOaRuleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<OaApprovalRule>) => {
      const res = await apiClient.post(OA_ADMIN_API.rules, data);
      return extractApiData<OaApprovalRule>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OA_ADMIN_KEYS.rules.all });
    },
  });
}

/** 删除审批规则 */
export function useDeleteOaRuleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${OA_ADMIN_API.rules}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OA_ADMIN_KEYS.rules.all });
    },
  });
}
