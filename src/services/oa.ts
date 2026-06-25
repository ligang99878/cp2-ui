/**
 * OA (Office Automation，办公自动化) 服务层 - 封装 OA 域 API 调用
 *
 * 后端路由（global prefix `mdm`）：
 *   /mdm/oa/applications/**  — OA 申请单 CRUD + 提交 + 撤销
 *
 * 前端经 apiClient (baseURL `/mdm`) 调用；流程历史走 workflowClient。
 */
import { apiClient, workflowClient } from '@/api-client';
import { extractApiData, extractApiList } from '@/api/api-utils';

// ── Types ─────────────────────────────────────────────────────────

/** OA 申请类型 */
export type OaApplicationType = 'LEAVE' | 'EXPENSE' | 'RESIGNATION';

/** OA 申请状态 */
export type OaApplicationStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

/** OA 申请单摘要（列表视图） */
export interface OaApplication {
  id: string;
  tenantId: string;
  applicantId: string;
  applicantName?: string | null;
  applicationType: OaApplicationType;
  title: string;
  status: OaApplicationStatus;
  formData?: Record<string, unknown> | null;
  /** 当前审批节点名 */
  currentNodeName?: string | null;
  /** 关联的 workflow 实例 ID */
  workflowInstanceId?: string | null;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** 后端可能返回的额外字段一律保留 */
  [key: string]: unknown;
}

/** OA 申请列表查询参数 */
export interface OaApplicationsParams {
  applicationType?: OaApplicationType | '';
  status?: OaApplicationStatus | '';
  page?: number;
  pageSize?: number;
}

/** 创建 OA 申请单参数 */
export interface CreateOaApplicationInput {
  applicationType: OaApplicationType;
  title: string;
  formData?: Record<string, unknown>;
}

/** 更新 OA 申请单参数 */
export type UpdateOaApplicationInput = Partial<Pick<OaApplication, 'title' | 'formData'>>;

// ── 审批历史类型 ──────────────────────────────────────────

/** 审批历史节点类型 */
export type FlowHistoryAction = 'START' | 'APPROVE' | 'REJECT' | 'DELEGATE' | string;

/** 审批历史条目 */
export interface FlowHistoryItem {
  id: string;
  instanceId: string;
  nodeKey?: string | null;
  nodeName?: string | null;
  /** 动作类型 */
  action: FlowHistoryAction;
  /** 操作人 ID */
  operatorId?: string | null;
  /** 操作人名称 */
  operatorName?: string | null;
  /** 审批意见 */
  comment?: string | null;
  createdAt: string;
  [key: string]: unknown;
}

// ── API 路径 ──────────────────────────────────────────────────────

const OA_API = {
  applications: '/oa/applications',
} as const;

// ── 内部工具 ─────────────────────────────────────────────────────

/** 过滤掉空字符串参数，避免传给后端 */
function buildApplicationsParams(params?: OaApplicationsParams): Record<string, unknown> {
  if (!params) return {};
  return {
    ...params,
    ...(params.applicationType === '' && { applicationType: undefined }),
    ...(params.status === '' && { status: undefined }),
  };
}

// ── OA 申请单 ─────────────────────────────────────────────────────

/** 获取 OA 申请单列表 */
export async function fetchOaApplications(
  params?: OaApplicationsParams,
): Promise<OaApplication[]> {
  const res = await apiClient.get(OA_API.applications, {
    params: buildApplicationsParams(params),
  });
  return extractApiList<OaApplication>(res);
}

/** 获取 OA 申请单详情 */
export async function fetchOaApplication(id: string): Promise<OaApplication> {
  const res = await apiClient.get(`${OA_API.applications}/${id}`);
  return extractApiData<OaApplication>(res);
}

/** 创建 OA 申请单（DRAFT 状态） */
export async function createOaApplication(
  data: CreateOaApplicationInput,
): Promise<OaApplication> {
  const res = await apiClient.post(OA_API.applications, data);
  return extractApiData<OaApplication>(res);
}

/** 更新 OA 申请单（仅 DRAFT 状态可编辑） */
export async function updateOaApplication(
  id: string,
  data: UpdateOaApplicationInput,
): Promise<OaApplication> {
  const res = await apiClient.patch(`${OA_API.applications}/${id}`, data);
  return extractApiData<OaApplication>(res);
}

/** 提交 OA 申请单（DRAFT → PENDING，触发流程启动） */
export async function submitOaApplication(id: string): Promise<OaApplication> {
  const res = await apiClient.post(`${OA_API.applications}/${id}/submit`);
  return extractApiData<OaApplication>(res);
}

/** 撤回 OA 申请单（PENDING → CANCELLED） */
export async function cancelOaApplication(id: string): Promise<OaApplication> {
  const res = await apiClient.post(`${OA_API.applications}/${id}/cancel`);
  return extractApiData<OaApplication>(res);
}

/** 删除 OA 申请单（仅 DRAFT 允许） */
export async function deleteOaApplication(id: string): Promise<void> {
  await apiClient.delete(`${OA_API.applications}/${id}`);
}

// ── 审批历史 ───────────────────────────────────────────

/** 获取流程实例审批历史 */
export async function fetchFlowInstanceHistories(
  instanceId: string,
): Promise<FlowHistoryItem[]> {
  const res = await workflowClient.get(`/histories/${instanceId}`);
  return extractApiList<FlowHistoryItem>(res);
}
