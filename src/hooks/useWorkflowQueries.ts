/**
 * useWorkflowQueries — 审批工作流 React Query hooks
 *
 * 封装 Workflow 域（流程定义 / 审批待办）的查询与变更操作，
 * 供 (tenant)/workflow/** 页面使用。
 *
 * 后端路由（global prefix `mdm`）：
 *   /mdm/workflow/definitions/**  — 流程定义 CRUD + 发布 + 克隆
 *   /mdm/workflow/tasks/**        — 审批任务列表 + 通过 / 驳回
 *
 * 前端经 workflowClient（baseURL `/mdm`）直接调用同源后端。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from './query-keys';

import { extractApiList, extractApiData } from '@/api/api-utils';
import { workflowClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

/** 流程定义状态 */
export type FlowDefinitionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'DEPRECATED';

/** 流程作用域 */
export type FlowScope = 'PLATFORM' | 'TENANT';

/** 流程定义实体（与后端 FlowDefinition 主表对齐） */
export interface FlowDefinition {
  id: string;
  tenantId: string;
  flowCode: string;
  name: string;
  description?: string | null;
  scope: FlowScope;
  sourceTemplateId?: string | null;
  businessType: string;
  version: number;
  status: FlowDefinitionStatus;
  modelJson: Record<string, unknown>;
  designerJson?: Record<string, unknown> | null;
  formConfig?: Record<string, unknown> | null;
  callbackConfig?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/** 审批任务（精简视图：用于列表展示） */
export interface FlowTaskSummary {
  id: string;
  instanceId: string;
  nodeKey?: string;
  nodeName?: string;
  status?: string;
  /** 流程实例所属流程定义信息 */
  flowName?: string;
  flowCode?: string;
  businessType?: string;
  /** 发起人信息 */
  initiatorId?: string;
  initiatorName?: string;
  /** 审批动作（已审批列表使用） */
  action?: string;
  comment?: string | null;
  /** 时间字段 */
  createdAt?: string;
  completedAt?: string | null;
  /** 我发起的列表使用：流程实例当前状态 / 当前节点名称 */
  instanceStatus?: string;
  currentNodeName?: string;
  /** 后端可能返回的额外字段一律保留 */
  [key: string]: unknown;
}

// ── API 路径 ──────────────────────────────────────────────────────

const WORKFLOW_API = {
  definitions: '/definitions', // 流程定义
  tasks: '/tasks', // 审批任务
} as const;

// ── 流程定义 ────────────────────────────────────────────────────

/** 查询流程定义列表（含当前租户 + 平台模板） */
export function useWorkflowDefinitionsQuery(params?: Record<string, unknown>) {
  return useQuery<FlowDefinition[]>({
    queryKey: queryKeys.workflow.definitions.list(params),
    queryFn: async () => {
      const res = await workflowClient.get(WORKFLOW_API.definitions, { params });
      return extractApiList<FlowDefinition>(res);
    },
    staleTime: 30_000,
  });
}

/** 查询单条流程定义详情 */
export function useWorkflowDefinitionDetailQuery(id: string | null | undefined) {
  return useQuery<FlowDefinition>({
    queryKey: queryKeys.workflow.definitions.detail(id ?? ''),
    queryFn: async () => {
      const res = await workflowClient.get(`${WORKFLOW_API.definitions}/${id}`);
      return extractApiData<FlowDefinition>(res);
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

/** 创建流程定义（DRAFT 状态） */
export function useCreateWorkflowDefinitionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await workflowClient.post(WORKFLOW_API.definitions, data);
      return extractApiData<FlowDefinition>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.definitions.all });
    },
  });
}

/** 更新流程定义（仅 DRAFT 状态可编辑） */
export function useUpdateWorkflowDefinitionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await workflowClient.patch(`${WORKFLOW_API.definitions}/${id}`, data);
      return extractApiData<FlowDefinition>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.definitions.all });
    },
  });
}

/** 软删除流程定义（仅 DRAFT / ARCHIVED 允许） */
export function useDeleteWorkflowDefinitionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await workflowClient.delete(`${WORKFLOW_API.definitions}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.definitions.all });
    },
  });
}

/** 发布流程定义（DRAFT → PUBLISHED） */
export function usePublishWorkflowDefinitionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await workflowClient.post(`${WORKFLOW_API.definitions}/${id}/publish`);
      return extractApiData<FlowDefinition>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.definitions.all });
    },
  });
}

/** 从平台模板克隆为本租户草稿 */
export function useCloneWorkflowDefinitionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await workflowClient.post(`${WORKFLOW_API.definitions}/${id}/clone`);
      return extractApiData<FlowDefinition>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.definitions.all });
    },
  });
}

// ── 审批任务 ────────────────────────────────────────────────────

/** 我的待审批列表 */
export function useMyPendingTasksQuery(params?: Record<string, unknown>) {
  return useQuery<FlowTaskSummary[]>({
    queryKey: queryKeys.workflow.tasks.myPending(params),
    queryFn: async () => {
      const res = await workflowClient.get(`${WORKFLOW_API.tasks}/my-pending`, { params });
      return extractApiList<FlowTaskSummary>(res);
    },
    staleTime: 10_000,
  });
}

/** 我的已审批列表 */
export function useMyCompletedTasksQuery(params?: Record<string, unknown>) {
  return useQuery<FlowTaskSummary[]>({
    queryKey: queryKeys.workflow.tasks.myCompleted(params),
    queryFn: async () => {
      const res = await workflowClient.get(`${WORKFLOW_API.tasks}/my-completed`, { params });
      return extractApiList<FlowTaskSummary>(res);
    },
    staleTime: 10_000,
  });
}

/** 我发起的审批列表 */
export function useMyInitiatedTasksQuery(params?: Record<string, unknown>) {
  return useQuery<FlowTaskSummary[]>({
    queryKey: queryKeys.workflow.tasks.myInitiated(params),
    queryFn: async () => {
      const res = await workflowClient.get(`${WORKFLOW_API.tasks}/my-initiated`, { params });
      return extractApiList<FlowTaskSummary>(res);
    },
    staleTime: 10_000,
  });
}

/** 通过审批任务 */
export function useApproveTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment?: string }) => {
      const res = await workflowClient.post(`${WORKFLOW_API.tasks}/${id}/approve`, { comment });
      return extractApiData<unknown>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.tasks.all });
    },
  });
}

/** 驳回审批任务 */
export function useRejectTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment?: string }) => {
      const res = await workflowClient.post(`${WORKFLOW_API.tasks}/${id}/reject`, { comment });
      return extractApiData<unknown>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workflow.tasks.all });
    },
  });
}
