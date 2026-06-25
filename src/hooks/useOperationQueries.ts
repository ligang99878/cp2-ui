/**
 * useOperationQueries — 工序/工序类型/物料分类的 React Query hooks
 *
 * 封装工序相关辅助数据的获取操作，
 * 供 BomConfigGrid、StepConfigPanel 等组件使用（R17）。
 */

import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from './query-keys';

import { extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

export interface OperationListItem {
  id: string;
  code: string;
  name: string;
  operationTypeId?: string;
  [key: string]: unknown;
}

export interface MaterialTypeListItem {
  id: string;
  code: string;
  name: string;
  [key: string]: unknown;
}

// ── 查询 Hooks ───────────────────────────────────────────────────

/** 工序类型列表 */
export function useOperationTypesListQuery() {
  return useQuery<OperationListItem[]>({
    queryKey: queryKeys.operationType.list(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.operationTypes.list(), { params: { all: true } });
      return extractApiList<OperationListItem>(res);
    },
    staleTime: 5 * 60 * 1000,
    throwOnError: false,
  });
}

/** 工序列表 */
export function useOperationsListQuery() {
  return useQuery<OperationListItem[]>({
    queryKey: queryKeys.operation.list(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.operations.list(), { params: { all: true } });
      return extractApiList<OperationListItem>(res);
    },
    staleTime: 5 * 60 * 1000,
    throwOnError: false,
  });
}

/** 物料分类列表（排序） */
export function useItemCategoriesListQuery() {
  return useQuery<MaterialTypeListItem[]>({
    queryKey: queryKeys.itemCategory.list(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.itemCategories.list(), {
        params: { all: true, sortBy: 'sortOrder', sortOrder: 'asc' },
      });
      return extractApiList<MaterialTypeListItem>(res);
    },
    staleTime: 5 * 60 * 1000,
    throwOnError: false,
  });
}
