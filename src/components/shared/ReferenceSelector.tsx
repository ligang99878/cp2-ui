'use client';

import { designTokens, InlineGroup } from '@pane/web-core';
import { TreeSelect } from 'antd';
import React, { useMemo, useRef } from 'react';

import { useReferenceOptionsQuery, type ReferenceFlatItem } from '@/hooks/useSharedQueries';

interface ReferenceSelectorProps {
  /** 引用目标的 Entity Type code（如 'ItemCategory'、'Bom'），对应 PropertySchema 中的 referenceTarget */
  referenceTarget: string;
  /**
   * 通用属性过滤条件（对应三级引用的第二+三级）。
   * key = 目标类型 properties JSONB 中的属性名，value = 过滤值。
   * 空值（undefined/null/''）的 key 自动忽略，等价于不过滤该属性。
   * 映射到 API: GET /api/:entityPath?key=value
   */
  filters?: Record<string, string | undefined | null>;
  /** 选中的 Instance.id */
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  /**
   * 选中实例变化时回调完整原始数据（来自统一 API 响应）。
   * 消费方可据此获取业务属性（如 processOptions），无需额外 fetch。
   * 传 null 表示清除选择。
   */
  onSelectItem?: (item: Record<string, unknown> | null) => void;
  disabled?: boolean;
  /** 内联模式（无外层容器） */
  inline?: boolean;
  /** 标题 */
  title?: string;
  /** 下拉框占位文字 */
  placeholder?: string;
  /** 宽度缩半（inline 模式下 120px） */
  halfWidth?: boolean;
}

// Reference option row type
type RefOptionRow = { id?: string | number } & Record<string, unknown>;

interface TreeNode {
  value: string;
  title: string;
  children?: TreeNode[];
  isLeaf?: boolean;
}

/** 将平面列表按 parentId 构建为树结构 */
function buildTreeData(items: ReferenceFlatItem[]): TreeNode[] {
  const map = new Map<string, TreeNode>();
  const roots: TreeNode[] = [];

  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);

  for (const item of sorted) {
    map.set(item.id, { value: item.id, title: item.displayName || item.code, children: [] });
  }

  for (const item of sorted) {
    const node = map.get(item.id)!;
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }

  const clean = (nodes: TreeNode[]): TreeNode[] =>
    nodes.map((n) => {
      if (!n.children || n.children.length === 0) {
        return { value: n.value, title: n.title, isLeaf: true };
      }
      return { ...n, children: clean(n.children) };
    });

  return clean(roots);
}

/**
 * 平台标准引用选择器（Reference Selector）
 *
 * 元数据驱动：接收 referenceTarget（Entity Type code），通过统一实体实例 API 加载条目列表。
 * 当数据具有 parentId 属性时自动构建树形结构，支持逐层筛选。
 *
 * 符合 AGENTS.md 规则 15-17（三级引用默认机制）：
 * - PropertySchema 声明 referenceTarget → 本组件自动渲染 → 零自定义代码
 *
 * API: GET /api/:entityPath?pageSize=200
 */
export function ReferenceSelector({ referenceTarget, filters, value, onChange, onSelectItem, disabled, inline, title, placeholder, halfWidth }: ReferenceSelectorProps) {
  // 保留原始 API 响应数据，供 onSelectItem 回调使用
  const rawItemsRef = useRef<RefOptionRow[]>([]);

  // 清理 filters：移除值为 undefined/null/'' 的 key，仅保留有效过滤条件
  const effectiveFilters = useMemo(() => {
    if (!filters) return {};
    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(filters)) {
      if (val != null && val !== '') result[key] = val;
    }
    return result;
  }, [filters]);

  const { data: flatItems, isLoading, error } = useReferenceOptionsQuery(referenceTarget, effectiveFilters, rawItemsRef);

  const treeData = useMemo(() => buildTreeData(flatItems ?? []), [flatItems]);

  const handleChange = (v: string | undefined) => {
    const id = v ?? null;
    onChange(id);
    if (onSelectItem) {
      const rawItem = id ? rawItemsRef.current.find((item) => item.id === id) ?? null : null;
      onSelectItem(rawItem);
    }
  };

  const selectElement = (
    <TreeSelect
      placeholder={placeholder || '请选择'}
      value={value || undefined}
      onChange={handleChange}
      disabled={disabled}
      allowClear
      treeDefaultExpandAll
      treeData={treeData}
      loading={isLoading}
      style={{ width: inline ? (halfWidth ? 120 : 240) : '100%' }}
      size={inline ? 'small' : 'middle'}
      notFoundContent={isLoading ? '加载中...' : error ? `加载失败: ${(error as Error).message}` : '暂无数据'}
      showSearch={{ treeNodeFilterProp: 'title' }}
    />
  );

  if (inline) {
    return (
      <InlineGroup>
        {title && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, flexShrink: 0 }}>{title}</span>
        )}
        {selectElement}
      </InlineGroup>
    );
  }

  return selectElement;
}
