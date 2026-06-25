/**
 * useStepDetailDataQuery — BOM 步骤详情面板的数据加载 Hook
 *
 * 从 StepDetailPanel.tsx 提取，使数据层与渲染层分离，
 * 同时满足 no-direct-api-in-component 规则（hooks 文件豁免）。
 */
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useCallback } from 'react';

import { extractApiList } from '@/api/api-utils';
import { itemCategoryApi } from '@/api/item-category.api';
import { operationApi, operationTypeApi } from '@/api/operation.api';
import { fetchProcessableItems } from '@/services/mdm';

// ── 树数据节点类型 ────────────────────────────────────────────────

export interface TreeNode {
  value: string;
  title: string;
  children?: TreeNode[];
  isLeaf?: boolean;
}

// ── 前缀常量 ──────────────────────────────────────────────────────

export const PREFIX_OP = 'op:';
export const PREFIX_OPT = 'opt:';
export const PREFIX_ITEM = 'item:';
export const PREFIX_CAT = 'cat:';

// ── 辅助：解析/构造带前缀的值 ─────────────────────────────────────

export function parsePrefixed(value: string | undefined): { type: 'op' | 'opt' | 'item' | 'cat' | null; id: string | null } {
  if (!value) return { type: null, id: null };
  if (value.startsWith(PREFIX_OP)) return { type: 'op', id: value.slice(PREFIX_OP.length) };
  if (value.startsWith(PREFIX_OPT)) return { type: 'opt', id: value.slice(PREFIX_OPT.length) };
  if (value.startsWith(PREFIX_ITEM)) return { type: 'item', id: value.slice(PREFIX_ITEM.length) };
  if (value.startsWith(PREFIX_CAT)) return { type: 'cat', id: value.slice(PREFIX_CAT.length) };
  return { type: null, id: null };
}

// ── 辅助：构建工序混合树 ─────────────────────────────────────────

export function buildOperationTree(
  opTypes: Array<{ id: string; code: string; name?: string; parentId?: string | null }>,
  operations: Array<{ id: string; code: string; name?: string; operationTypeId?: string }>,
): TreeNode[] {
  const opsByType = new Map<string, typeof operations[number][]>();
  for (const op of operations) {
    const tid = op.operationTypeId ?? 'null';
    const arr = opsByType.get(tid) ?? [];
    arr.push(op);
    opsByType.set(tid, arr);
  }

  function build(parentId: string | null): TreeNode[] {
    const nodes: TreeNode[] = [];
    for (const t of opTypes) {
      if ((t.parentId ?? null) === parentId) {
        const children = build(t.id);
        const typeOps = opsByType.get(t.id) ?? [];
        for (const op of typeOps) {
          children.push({
            value: `${PREFIX_OP}${op.id}`,
            title: `${op.code} ${op.name ?? ''}`.trim(),
            isLeaf: true,
          });
        }
        nodes.push({
          value: `${PREFIX_OPT}${t.code}`,
          title: t.name ?? t.code,
          children: children.length > 0 ? children : undefined,
          isLeaf: false,
        });
      }
    }
    return nodes;
  }

  return build(null);
}

// ── 辅助：构建物料分类树骨架 ─────────────────────────────────────

export function buildMaterialTreeSkeleton(
  categories: Array<{ id: string; code: string; name?: string; parentId?: string | null }>,
): TreeNode[] {
  function build(parentId: string | null): TreeNode[] {
    const nodes: TreeNode[] = [];
    for (const c of categories) {
      if ((c.parentId ?? null) === parentId) {
        nodes.push({
          value: `${PREFIX_CAT}${c.id}`,
          title: c.name ?? c.code,
          children: build(c.id),
          isLeaf: false,
        });
      }
    }
    return nodes;
  }
  return build(null);
}

// ═══════════════════════════════════════════════════════════════════
// useStepDetailDataQuery — 抽取数据加载/派生 hooks，避免组件顶层 hook 数超限
// ═══════════════════════════════════════════════════════════════════

export function useStepDetailDataQuery() {
  // ── 加载工序类型 & 工序 ──────────────────────────────────────────
  const { data: opTypesData, isLoading: opTypesLoading } = useQuery({
    queryKey: ['operation-types', 'all-flat'],
    queryFn: async () => {
      const res = await operationTypeApi.list({ all: true });
      return extractApiList<{ id: string; code: string; name?: string; parentId?: string | null }>(res);
    },
    staleTime: 60_000,
  });

  const { data: operationsData, isLoading: opsLoading } = useQuery({
    queryKey: ['operations', 'all-flat'],
    queryFn: async () => {
      const res = await operationApi.list({ all: true });
      return extractApiList<{ id: string; code: string; name?: string; operationTypeId?: string }>(res);
    },
    staleTime: 60_000,
  });

  const opTreeData = useMemo(() => {
    if (!opTypesData || !operationsData) return [];
    return buildOperationTree(opTypesData, operationsData);
  }, [opTypesData, operationsData]);

  // ── 加载物料分类树 ───────────────────────────────────────────────
  const { data: categoryTreeData, isLoading: catLoading } = useQuery({
    queryKey: ['item-categories', 'tree'],
    queryFn: async () => {
      const res = await itemCategoryApi.tree();
      return extractApiList<{ id: string; code: string; name?: string; parentId?: string | null }>(res);
    },
    staleTime: 60_000,
  });

  // 物料树骨架：直接由分类树派生（useMemo 替代 useEffect + setState）
  const materialTreeSkeleton = useMemo<TreeNode[]>(
    () => (categoryTreeData ? buildMaterialTreeSkeleton(categoryTreeData) : []),
    [categoryTreeData],
  );

  // 异步加载的物料子节点：以分类节点 value 为键，独立于骨架存放
  const [appendedItems, setAppendedItems] = useState<Record<string, TreeNode[]>>({});

  const materialTreeData = useMemo<TreeNode[]>(() => {
    const merge = (nodes: TreeNode[]): TreeNode[] =>
      nodes.map((n) => {
        const extras = appendedItems[n.value] ?? [];
        const mergedChildren = n.children ? merge(n.children) : undefined;
        const finalChildren = [...(mergedChildren ?? []), ...extras];
        return finalChildren.length > 0 ? { ...n, children: finalChildren } : n;
      });
    return merge(materialTreeSkeleton);
  }, [materialTreeSkeleton, appendedItems]);

  // ── 异步加载分类下的物料 ─────────────────────────────────────────
  const loadMaterialChildren = useCallback(async (node: unknown) => {
    const nodeObj = typeof node === 'object' && node !== null && 'value' in node ? node : null;
    const nodeValue = nodeObj ? (typeof nodeObj.value === 'string' || typeof nodeObj.value === 'number' ? nodeObj.value : undefined) : undefined;
    if (!nodeValue) return;
    const key = String(nodeValue);
    const parsed = parsePrefixed(key);
    if (parsed.type !== 'cat' || !parsed.id) return;

    try {
      const items = await fetchProcessableItems({ categoryId: parsed.id, all: true });
      const itemNodes: TreeNode[] = items.map((it) => ({
        value: `${PREFIX_ITEM}${it.id}`,
        title: it.name || it.id,
        isLeaf: true,
      }));

      setAppendedItems((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), ...itemNodes],
      }));
    } catch {
      // 静默失败，用户可重试展开
    }
  }, []);

  return {
    opTypesData,
    operationsData,
    categoryTreeData,
    opTreeData,
    materialTreeData,
    loadMaterialChildren,
    isLoadingTree: opTypesLoading || opsLoading || catLoading,
  };
}
