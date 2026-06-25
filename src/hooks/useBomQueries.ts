/**
 * useBomQueries — BOM 相关的 React Query hooks
 *
 * 封装所有 BOM 领域的数据获取和变更操作，
 * 组件层通过这些 hooks 访问 Server State（R17）。
 */

import { MDG_API } from '@pane/shared';
import type { BomTemplateSchema } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from './query-keys';

import { extractApiData, extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';
import type { BomTenantContextResponse } from '@/types/bom.types';

// ── 路径常量 ──────────────────────────────────────────────────────

const BOM_BASE = MDG_API.boms.list();

// ── 类型导出 ──────────────────────────────────────────────────────

/** BOM 列表项（用于 BomConfigPanel 等消费方） */
export interface BomListItem {
  id: string;
  code: string;
  name: string;
  bomType: string;
  parentBomId: string | null;
  publishStatus: string;
  isPreferred: boolean;
  itemCode: string | null;
  itemName: string | null;
}

// ── 查询 Hooks ───────────────────────────────────────────────────

/** BOM 聚合详情（含 steps/lines 嵌套） */
export function useBomDetailQuery(bomId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.bom.detail(bomId),
    queryFn: async () => {
      const res = await apiClient.get(`${BOM_BASE}/${bomId}`);
      return res.data;
    },
    enabled: options?.enabled ?? !!bomId,
    staleTime: 60_000,
  });
}

/** BOM 树结构 */
export function useBomTreeQuery(bomId: string) {
  return useQuery({
    queryKey: queryKeys.bom.tree(bomId),
    queryFn: async () => {
      const res = await apiClient.get(`${BOM_BASE}/${bomId}/tree`);
      return res.data;
    },
    enabled: !!bomId,
    staleTime: 30_000,
  });
}

/** 物料候选列表（按分类筛选，用于 BOM 生成向导） */
export function useMaterialCandidatesQuery(categoryId: string | null | undefined, search: string) {
  return useQuery<Array<{ id: string; code: string; name: string }>>({
    queryKey: queryKeys.bom.materialCandidates(categoryId, search),
    queryFn: async () => {
      const params: Record<string, unknown> = { pageSize: 50 };
      if (search) params.search = search;
      if (categoryId) params.categoryId = categoryId;
      const res = await apiClient.get(MDG_API.items.list(), { params });
      const list = extractApiList<Record<string, unknown>>(res);
      return list.map((obj) => ({
        id: obj.id as string,
        code: obj.code as string,
        name: (obj.displayName ?? obj.name ?? '') as string,
      }));
    },
    staleTime: 30_000,
  });
}

/** 按产出物料 ID 查询关联 BOM 列表（含 CONFIGURABLE / STANDARD） */
export function useBomsByItemQuery(itemId: string | null | undefined) {
  return useQuery<BomListItem[]>({
    queryKey: queryKeys.bom.byItem(itemId ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(BOM_BASE, {
        params: { itemId, all: true },
      });
      const list = extractApiList<Record<string, unknown>>(res);
      return list.map((bom) => ({
        id: bom.id as string,
        code: bom.code as string,
        name: bom.name as string,
        bomType: bom.bomType as string,
        parentBomId: (bom.parentBomId as string) ?? null,
        publishStatus: bom.publishStatus as string,
        isPreferred: ((bom.extensions as Record<string, unknown>)?.isPreferred === true),
        itemCode: ((bom.item as Record<string, unknown>)?.code as string) ?? null,
        itemName: ((bom.item as Record<string, unknown>)?.name as string) ?? null,
      }));
    },
    enabled: !!itemId,
    staleTime: 60_000,
  });
}

/** BOM 租户配置空间（候选物料/工序/特征） */
export function useBomTenantContextQuery(bomId: string | null | undefined) {
  return useQuery<BomTenantContextResponse>({
    queryKey: queryKeys.bom.tenantContext(bomId ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.boms.tenantContext(bomId!));
      return extractApiData<BomTenantContextResponse>(res);
    },
    enabled: !!bomId,
    staleTime: 60_000,
  });
}

/** BOM 模板选配 Schema（由模板元数据驱动渲染表单） */
export function useBomTemplateSchemaQuery(templateId: string | null | undefined) {
  return useQuery<BomTemplateSchema>({
    queryKey: queryKeys.bomTemplate.schema(templateId ?? ''),
    queryFn: async () => {
      const res = await apiClient.get(`/api/bom-templates/${templateId!}/schema`);
      return extractApiData<BomTemplateSchema>(res);
    },
    enabled: !!templateId,
    staleTime: 60_000,
  });
}

// ── 变更 Hooks ───────────────────────────────────────────────────

/** Upsert BOM 工序步骤 + 行项目 */
export function useBomUpsertStepsMutation(bomId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (steps: unknown[]) => {
      const res = await apiClient.put(`${BOM_BASE}/${bomId}/steps`, steps);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bom.detail(bomId) });
    },
    onError: (error) => {
      console.error('[BOM upsertSteps error]', error);
    },
  });
}

/** 获取可加工品物料列表（订单选配用） */
export function useProcessableItemsQuery(enabled = true) {
  return useQuery<Array<{ id: string; code: string; name: string }>>({
    queryKey: ['processable-items'],
    queryFn: async () => {
      const res = await apiClient.get('/api/sales-orders/items/processable');
      const list = extractApiList<Record<string, unknown>>(res);
      return list.map((obj) => ({
        id: (obj.id ?? '') as string,
        code: (obj.code ?? '') as string,
        name: ((obj.displayName ?? obj.standardName ?? obj.name ?? '') as string),
      }));
    },
    enabled,
    staleTime: 60_000,
  });
}
