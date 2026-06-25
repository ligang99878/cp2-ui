/**
 * 选择器多选状态管理 Hook（Picker Selection State Management Hook）
 *
 * 职责（Responsibility）：
 * - 维护跨分页（across pages）保留的多选项 Map（selected map）
 * - 区分「单选 single / 多选 multiple」两种模式（mode）
 * - 提供切换、清空、判断、批量选择等原子操作（atomic operations）
 * - 支持「禁选项 excludeIds」过滤（已在调用方所选的 IDs，不允许重复添加）
 *
 * 设计要点（Design notes）：
 * - 使用 Map<string, T> 而非 Set<string>：保留完整 item 对象（object），
 *   便于父组件在 confirm 时直接拿到完整数据，避免再次从分页缓存中查找
 * - 单选模式（single mode）下 toggle 会先清空已有选择再加入，保证 size <= 1
 */

import { useCallback, useMemo, useState } from 'react';

import type { PickerItem } from './types';

// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/** 选择模式（Selection mode） */
export type PickerSelectionMode = 'single' | 'multiple';

/** Hook 入参（Hook arguments） */
export interface UsePickerSelectionOptions {
  /** 选择模式（Selection mode），默认 'multiple' */
  mode?: PickerSelectionMode;
  /**
   * 禁选项 ID 列表（Excluded ids）
   *
   * 通常来自父组件「已添加到表单中」的物料 ID，避免重复选择。
   * 这些 ID 在 isDisabled 中返回 true，UI 应渲染为禁用 checkbox。
   */
  excludeIds?: string[];
}

/** Hook 返回值（Hook return shape） */
export interface UsePickerSelectionReturn<T extends PickerItem> {
  /** 已选数量（Selected count） */
  readonly selectedCount: number;
  /** 已选项数组（Selected items array，按插入顺序 by insertion order） */
  readonly selectedArray: ReadonlyArray<T>;
  /** 已选 ID 数组（Selected ids，用于 antd Table rowSelection.selectedRowKeys） */
  readonly selectedKeys: ReadonlyArray<string>;

  /** 判断是否已选中（Whether the given id is selected） */
  isSelected(id: string): boolean;
  /** 判断是否禁用（Whether the given id is disabled by excludeIds） */
  isDisabled(id: string): boolean;

  /** 切换单条（Toggle a single item by id） */
  toggle(id: string, item: T): void;
  /** 批量勾选（Select multiple items at once，通常用于「全选当前页」） */
  selectAll(items: ReadonlyArray<T>): void;
  /** 批量取消（Deselect multiple items at once，通常用于「全不选当前页」） */
  deselectAll(ids: ReadonlyArray<string>): void;
  /** 清空所有选择（Clear all selections） */
  clear(): void;
}

// ============================================================================
// Hook 实现（Hook Implementation）
// ============================================================================

/**
 * usePickerSelection — 物料选择器多选状态管理
 *
 * @typeParam T 物料对象类型（须扩展 PickerItem）
 */
export function usePickerSelection<T extends PickerItem>(
  options: UsePickerSelectionOptions = {},
): UsePickerSelectionReturn<T> {
  const { mode = 'multiple', excludeIds } = options;

  // 已选 Map（Selected items map，key 为 id，value 为完整 item）
  const [selectedMap, setSelectedMap] = useState<Map<string, T>>(
    () => new Map<string, T>(),
  );

  // 禁选 ID Set（Disabled ids as Set，避免每次 includes O(n) 查找）
  const excludeIdSet = useMemo<ReadonlySet<string>>(
    () => new Set(excludeIds ?? []),
    [excludeIds],
  );

  // ── 派生只读视图（Derived read-only views） ──
  const selectedKeys = useMemo<string[]>(
    () => Array.from(selectedMap.keys()),
    [selectedMap],
  );
  const selectedArray = useMemo<T[]>(
    () => Array.from(selectedMap.values()),
    [selectedMap],
  );
  const selectedCount = selectedMap.size;

  // ── 判断方法（Predicates） ──
  const isSelected = useCallback(
    (id: string): boolean => selectedMap.has(id),
    [selectedMap],
  );
  const isDisabled = useCallback(
    (id: string): boolean => excludeIdSet.has(id),
    [excludeIdSet],
  );

  // ── 单条切换（Toggle one） ──
  const toggle = useCallback(
    (id: string, item: T) => {
      // 禁选项不响应（Disabled ids are no-op）
      if (excludeIdSet.has(id)) return;
      setSelectedMap((prev) => {
        const next = new Map<string, T>(mode === 'single' ? [] : prev);
        if (prev.has(id)) {
          // 已选 → 取消（Already selected → unselect）
          next.delete(id);
        } else {
          // 未选 → 加入（Not selected → add）
          next.set(id, item);
        }
        return next;
      });
    },
    [mode, excludeIdSet],
  );

  // ── 批量选择（Select all in current page） ──
  const selectAll = useCallback(
    (items: ReadonlyArray<T>) => {
      if (items.length === 0) return;
      setSelectedMap((prev) => {
        // 单选模式（single mode）下批量选择无意义，仅取最后一项
        if (mode === 'single') {
          const last = items[items.length - 1];
          if (!last || excludeIdSet.has(last.id)) return prev;
          return new Map<string, T>([[last.id, last]]);
        }
        const next = new Map(prev);
        for (const item of items) {
          if (excludeIdSet.has(item.id)) continue;
          next.set(item.id, item);
        }
        return next;
      });
    },
    [mode, excludeIdSet],
  );

  // ── 批量取消（Deselect all in current page） ──
  const deselectAll = useCallback((ids: ReadonlyArray<string>) => {
    if (ids.length === 0) return;
    setSelectedMap((prev) => {
      const next = new Map(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
  }, []);

  // ── 全部清空（Clear all） ──
  const clear = useCallback(() => {
    setSelectedMap((prev) => (prev.size === 0 ? prev : new Map<string, T>()));
  }, []);

  return {
    selectedCount,
    selectedArray,
    selectedKeys,
    isSelected,
    isDisabled,
    toggle,
    selectAll,
    deselectAll,
    clear,
  };
}
