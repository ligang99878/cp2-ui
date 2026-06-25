/**
 * useCategoryAttributeQueries — CategoryAttributesPanel 的 React Query hooks
 *
 * 封装 char-bindings API 的查询与变更操作，
 * 将 API 调用从组件层抽离，满足 @mdm/no-direct-api-in-component 规则。
 */

import { EavTargetType } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { apiClient } from '@/api-client';

// ── 类型定义 ────────────────────────────────────────────────────

/** 后端返回的扩展属性绑定记录 */
export interface CharBinding {
  id: string;
  characteristicId: string;
  isActive?: boolean;
  sortOrder?: number;
  /** 派生公式（存储在 Assignment 级别） */
  derivedFormula?: string | null;
  /** 公式说明（存储在 Assignment 级别） */
  formulaDescription?: string | null;
  characteristic?: {
    id: string;
    code: string;
    name: string;
    dataType: string;
    /** 允许角色列表（FIXED / VARIANT / DERIVED） */
    allowedRoles?: string[];
    /** 派生公式表达式（Characteristic 级别的主公式） */
    formulaExpression?: string | null;
    unit?: { id: string; code: string; name: string; symbol?: string | null } | null;
    options?: Array<{ id: string; code?: string; label?: string; valueDisplay?: string }>;
  };
}

export interface CategoryBindingGroup {
  categoryId: string;
  bindings: CharBinding[];
}

// ── 查询 hooks ──────────────────────────────────────────────────

/** 查询目标对象已绑定的扩展属性 */
export function useCategoryAttributeBindingsQuery(
  categoryId: string,
  targetType: EavTargetType,
) {
  const queryKey = useMemo(
    () => ['char-bindings', targetType, categoryId] as const,
    [targetType, categoryId],
  );
  const query = useQuery<CharBinding[]>({
    queryKey,
    queryFn: async () => {
      // 统一空守卫：targetType 或 categoryId 缺失时直接返回空数组，避免后端报错
      if (!targetType || !categoryId) return [];
      const res = await apiClient.get('/api/char-bindings', {
        params: { targetType, targetId: categoryId },
      });
      const raw = res.data;
      const result: CharBinding[] = Array.isArray(raw) ? raw : raw?.data ?? [];
      return result;
    },
    enabled: !!categoryId && !!targetType,
    staleTime: 10_000,
  });
  return { ...query, queryKey };
}

/** 查询祖先分类已绑定的扩展属性，用于当前分类的继承展示 */
export function useInheritedCategoryAttributeBindingsQuery(
  categoryIds: string[],
  targetType: EavTargetType,
) {
  const normalizedCategoryIds = useMemo(
    () => categoryIds.filter(Boolean),
    [categoryIds],
  );
  const queryKey = useMemo(
    () => ['char-bindings', targetType, 'inherited', normalizedCategoryIds.join('|')] as const,
    [targetType, normalizedCategoryIds],
  );
  return useQuery<CategoryBindingGroup[]>({
    queryKey,
    queryFn: async () => {
      if (!targetType || normalizedCategoryIds.length === 0) return [];
      const responses = await Promise.all(
        normalizedCategoryIds.map(async (categoryId) => {
          const res = await apiClient.get('/api/char-bindings', {
            params: { targetType, targetId: categoryId },
          });
          const raw = res.data;
          const bindings: CharBinding[] = Array.isArray(raw) ? raw : raw?.data ?? [];
          return { categoryId, bindings };
        }),
      );
      return responses;
    },
    enabled: !!targetType && normalizedCategoryIds.length > 0,
    staleTime: 10_000,
  });
}

// ── 变更 hooks ──────────────────────────────────────────────────

/** 解绑（删除属性绑定记录） */
export function useUnbindCategoryAttributeMutation(
  queryKey: readonly unknown[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bindingId: string) => {
      await apiClient.delete(`/api/char-bindings/${bindingId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** 切换启用/停用 */
export function useToggleCategoryAttributeActiveMutation(
  queryKey: readonly unknown[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await apiClient.patch(`/api/char-bindings/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** 从已有属性库批量绑定到目标对象 */
export function useBatchBindCategoryAttributesMutation(
  queryKey: readonly unknown[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      categoryId,
      targetType,
      characteristicIds,
      currentCount,
    }: {
      categoryId: string;
      targetType: EavTargetType;
      characteristicIds: string[];
      currentCount: number;
    }) => {
      await apiClient.post('/api/char-bindings/batch-multi', {
        instanceIds: [categoryId],
        entityTypeCode: targetType,
        characteristics: characteristicIds.map((id, idx) => ({
          characteristicId: id,
          role: 'FIXED',
          inputMode: 'OPTIONAL',
          sortOrder: currentCount + idx,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}
