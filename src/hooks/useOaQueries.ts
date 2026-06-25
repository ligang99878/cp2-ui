/**
 * useOaQueries — OA 办公审批 React Query hooks
 *
 * 封装 OA 域（申请创建 / 提交）的变更操作，
 * 供 (tenant)/oa/** 页面使用。
 *
 * 后端路由（global prefix `mdm`）：
 *   POST /mdm/oa/applications          — 创建申请草稿
 *   POST /mdm/oa/applications/:id/submit — 提交申请
 *
 * 前端经 apiClient（baseURL `/mdm`）调用，
 * 直接命中同源后端 `/mdm/*` 入口，不再依赖 Next.js rewrites（重写代理）。
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from './query-keys';

import { extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

/** 申请类型 */
export type OaApplicationType = 'LEAVE' | 'EXPENSE' | 'RESIGNATION';

/** 申请实体（与后端 OaApplication 对齐） */
export interface OaApplication {
  id: string;
  tenantId: string;
  applicationType: OaApplicationType;
  title: string;
  formData: Record<string, unknown>;
  status: string;
  applicantId: string;
  applicantName?: string;
  workflowInstanceId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 创建申请草稿的请求体 */
export interface CreateOaApplicationPayload {
  applicationType: OaApplicationType;
  title: string;
  formData: Record<string, unknown>;
}

// ── API 路径 ──────────────────────────────────────────────────────

const OA_API = {
  applications: '/oa/applications',
} as const;

// ── Mutations ────────────────────────────────────────────────────

/** 创建 OA 申请草稿 */
export function useCreateOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateOaApplicationPayload) => {
      const res = await apiClient.post(OA_API.applications, data);
      return extractApiData<OaApplication>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}

/** 提交 OA 申请（草稿 → 审批中） */
export function useSubmitOaApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; approverIds?: string[] }) => {
      const res = await apiClient.post(
        `${OA_API.applications}/${params.id}/submit`,
        { approverIds: params.approverIds },
      );
      return extractApiData<OaApplication>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.oa.applications.all });
    },
  });
}
