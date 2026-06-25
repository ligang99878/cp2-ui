/**
 * BOM API — 物理表架构下的 BOM 前端 API 层
 *
 * 路由规范：
 * - 所有操作统一由 BomController at /api/boms 处理
 * - 嵌套资源：/api/boms/:bomId/steps, /api/boms/:bomId/lines
 */

import { MDG_API } from '@pane/shared';

import { apiClient } from '@/api-client';

// ── 路径常量 ──────────────────────────────────────────────────────

const BASE = MDG_API.boms.list();

// ── 通用 CRUD ────────────────────────────────────────────────────

export const bomGenericApi = {
  /** 列表查询（bomType 筛选） */
  list: (params: { bomType?: string; all?: boolean; pageSize?: number; page?: number }) =>
    apiClient.get(BASE, { params }),

  /** 更新 BOM 实例属性（直接发送字段，不需要 attributes 包装） */
  update: (id: string, data: Record<string, unknown>) =>
    apiClient.patch(`${BASE}/${id}`, data),

  /** 发布 */
  publish: (id: string) =>
    apiClient.post(`${BASE}/${id}/publish`),

  /** 归档 */
  archive: (id: string, reason?: string) =>
    apiClient.post(`${BASE}/${id}/archive`, reason ? { reason } : {}),

  /** 退回草稿 */
  revertToDraft: (id: string) =>
    apiClient.post(`${BASE}/${id}/revert-to-draft`),
};

// ── 领域扩展操作 ────────────────────────────────────────────────────

export const bomDomainApi = {
  /** 创建 BOM */
  create: (dto: {
    name: string;
    bomType: string;
    code?: string;
    itemId?: string;
    description?: string;
  }) => apiClient.post(BASE, dto),

  /** 删除 BOM（级联删除 Steps/Lines） */
  delete: (id: string) => apiClient.delete(`${BASE}/${id}`),

  /** 聚合详情（含 steps/lines 嵌套） */
  getDetail: (id: string) => apiClient.get(`${BASE}/${id}`),

  /** 整体 upsert 工序步骤 + 行项目 */
  upsertSteps: (id: string, steps: unknown[]) =>
    apiClient.put(`${BASE}/${id}/steps`, steps),

  /** BOM 树展开 */
  getTree: (id: string, maxDepth?: number) =>
    apiClient.get(`${BASE}/${id}/tree`, {
      params: maxDepth != null ? { maxDepth } : undefined,
    }),

  /** 克隆 BOM（深拷贝含 steps + lines，新 BOM 为 DRAFT） */
  clone: (id: string) => apiClient.post(`${BASE}/${id}/clone`),
};
