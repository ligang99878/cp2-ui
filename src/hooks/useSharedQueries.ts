/**
 * useSharedQueries — 共享组件（DataType、Characteristics、Reference）的 React Query hooks
 *
 * 封装通用实体的数据获取和变更操作，
 * 组件层通过这些 hooks 访问 Server State（R17）。
 */

import { MDG_API } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import React from 'react';

import { queryKeys } from './query-keys';

import { extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

export interface DataTypeOption {
  value: string;
  label: string;
  description?: string;
}

// ── DataType Hooks ────────────────────────────────────────────────

const FALLBACK_DATA_TYPES: DataTypeOption[] = [
  { value: 'String', label: '字符串' },
  { value: 'Integer', label: '整数' },
  { value: 'Decimal', label: '小数' },
  { value: 'Date', label: '日期' },
  { value: 'DateTime', label: '日期时间' },
  { value: 'Boolean', label: '布尔' },
  { value: 'Text', label: '长文本' },
  { value: 'File', label: '文件' },
  { value: 'Reference', label: '对象引用' },
  { value: 'DictReference', label: '字典引用' },
];

/** 数据类型枚举列表 */
export function useDataTypesQuery() {
  return useQuery<DataTypeOption[]>({
    queryKey: queryKeys.dataType.all,
    queryFn: async () => FALLBACK_DATA_TYPES,
    staleTime: 10 * 60 * 1000,
    placeholderData: FALLBACK_DATA_TYPES,
  });
}

// ── CharBinding Hooks ─────────────────────────────────────────────

/** 实体已绑定的特征列表 */
export function useCharBindingsQuery(entityId: string) {
  return useQuery({
    queryKey: queryKeys.charBinding.byEntity(entityId),
    queryFn: async () => {
      const resp = await apiClient.get(MDG_API.charBindings.list(), {
        params: { instanceId: entityId },
      });
      return resp.data;
    },
    enabled: !!entityId,
    staleTime: 30_000,
  });
}

/** 所有特征定义列表（用于"添加"选择器） */
export function useAllCharacteristicsQuery(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.characteristic.listAll(),
    queryFn: async () => {
      const resp = await apiClient.get(MDG_API.characteristics.list(), { params: { all: true } });
      return extractApiList<{
        id: string; code: string; name: string; dataType: string;
        allowedRoles?: string[]; defaultRole?: string | null;
      }>(resp);
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/** 创建属性绑定 */
export function useCreateCharBindingMutation(queryKey: unknown[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const resp = await apiClient.post(MDG_API.charBindings.create(), data);
      return resp.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error('属性绑定失败', error);
    },
  });
}

/** 更新属性绑定 */
export function useUpdateCharBindingMutation(queryKey: unknown[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const resp = await apiClient.patch(MDG_API.charBindings.update(id), data);
      return resp.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error('属性更新失败', error);
    },
  });
}

/** 删除属性绑定 */
export function useRemoveCharBindingMutation(queryKey: unknown[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bindId: string) => {
      const resp = await apiClient.delete(MDG_API.charBindings.delete(bindId));
      return resp.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error('移除属性绑定失败', error);
    },
  });
}

// ── Reference Hooks ───────────────────────────────────────────────

export const REFERENCE_TARGET_OPTIONS = [
  { value: 'Item', label: '物料' },
  { value: 'ItemCategory', label: '物料分类' },
  { value: 'Bom', label: 'BOM（物料清单）' },
  { value: 'Operation', label: '工序' },
  { value: 'OperationType', label: '工序类型' },
  { value: 'Characteristic', label: '特征' },
  { value: 'CharacteristicOption', label: '特征选项' },
  { value: 'WorkCenter', label: '工作中心' },
  { value: 'Equipment', label: '设备' },
  { value: 'UnitOfMeasure', label: '计量单位' },
  { value: 'Industry', label: '行业' },
  { value: 'WarehouseType', label: '仓库类型' },
] as const;

/** referenceTarget (Entity Type code) → 物理表 API 路径 */
const ENTITY_API_MAP: Record<string, string> = {
  Item: MDG_API.items.list(),
  ItemCategory: MDG_API.itemCategories.list(),
  Bom: MDG_API.boms.list(),
  Operation: MDG_API.operations.list(),
  OperationType: MDG_API.operationTypes.list(),
  Characteristic: MDG_API.characteristics.list(),
  CharacteristicOption: MDG_API.characteristicOptions.list(),
  WorkCenter: MDG_API.workCenters.list(),
  Equipment: MDG_API.equipments.list(),
  UnitOfMeasure: MDG_API.unitsOfMeasure.list(),
  Industry: MDG_API.industries.list(),
  WarehouseType: MDG_API.warehouseTypes.list(),
};

export interface ReferenceFlatItem {
  id: string;
  code: string;
  displayName: string;
  parentId: string | null;
  sortOrder: number;
}

/** 引用选择器 - 获取实体实例列表 */
export function useReferenceOptionsQuery(
  referenceTarget: string,
  effectiveFilters: Record<string, string>,
  rawItemsRef: React.RefObject<Record<string, unknown>[]>,
) {
  const apiPath = ENTITY_API_MAP[referenceTarget];

  return useQuery<ReferenceFlatItem[]>({
    queryKey: queryKeys.reference.options(referenceTarget, effectiveFilters),
    queryFn: async () => {
      if (!apiPath) throw new Error(`Unknown referenceTarget: ${referenceTarget}`);
      const res = await apiClient.get(apiPath, {
        params: { all: true, ...effectiveFilters },
      });
      const items: Record<string, unknown>[] = extractApiList<Record<string, unknown>>(res);

      // 缓存完整原始数据，供 onSelectItem 消费
      rawItemsRef.current = items;

      return items.map((item) => ({
        id: String(item.id ?? ''),
        code: String(item.code ?? ''),
        displayName: String(item.displayName ?? item.name ?? item.code ?? ''),
        parentId: typeof item.parentId === 'string' ? item.parentId : null,
        sortOrder: Number(item.sortOrder) || 0,
      }));
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!referenceTarget,
  });
}

// ── 树形对象配置（有父子层级的引用目标）────────────────────────────

/** 有树形结构的引用目标对象 code 集合 */
export const HIERARCHICAL_REFERENCE_TARGETS = new Set<string>([
  'ItemCategory',    // 物料分类
  'OperationType',   // 工序类型
  'Bom',             // BOM（BOM 模板本身有层级）
]);

/** AntD TreeSelect（树形选择器）所需的节点格式 */
export interface ReferenceTreeNode {
  value: string;   // 节点 code（过滤时使用）
  title: string;   // 节点显示名称
  key: string;
  children?: ReferenceTreeNode[];
}

/** 将扁平列表（含 parentId）转为 AntD TreeSelect 所需的树形结构 */
export function buildReferenceTree(
  items: Array<{ id: string; code: string; name: string; parentId: string | null }>,
): ReferenceTreeNode[] {
  const nodeMap = new Map<string, ReferenceTreeNode & { _id: string }>();
  for (const item of items) {
    nodeMap.set(item.id, { _id: item.id, value: item.code, title: item.name, key: item.code, children: [] });
  }
  const roots: ReferenceTreeNode[] = [];
  for (const item of items) {
    const node = nodeMap.get(item.id)!;
    if (item.parentId && nodeMap.has(item.parentId)) {
      nodeMap.get(item.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

/** 拉取树形引用目标（ItemCategory 或 OperationType）的扁平列表，仅在目标为树形对象时启用 */
export function useReferenceTreeQuery(referenceTarget: string) {
  const isHierarchical = HIERARCHICAL_REFERENCE_TARGETS.has(referenceTarget);
  const apiPath = isHierarchical ? ENTITY_API_MAP[referenceTarget] : undefined;

  const query = useQuery<Array<{ id: string; code: string; name: string; parentId: string | null }>>({
    queryKey: ['reference-tree', referenceTarget],
    queryFn: async () => {
      const res = await apiClient.get(apiPath!, { params: { all: true } });
      const items = extractApiList<Record<string, unknown>>(res);
      return items.map((item) => ({
        id: String(item.id ?? ''),
        code: String(item.code ?? ''),
        name: String(item.name ?? item.code ?? ''),
        parentId: typeof item.parentId === 'string' ? item.parentId : null,
      }));
    },
    staleTime: 30_000,
    enabled: isHierarchical && !!apiPath,
  });

  const treeData = React.useMemo(
    () => (query.data ? buildReferenceTree(query.data) : []),
    [query.data],
  );

  return { ...query, treeData, isHierarchical };
}
