'use client';

import React, { useState, forwardRef, useImperativeHandle, useEffect, useRef } from 'react';
import { Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { ICellEditorParams, ICellRendererParams } from 'ag-grid-community';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { designTokens } from '../../styles/design-tokens';

// ── 类型 ──

interface ReferenceEditorParams {
  entityTypeCode: string;
  displayField: string;
  valueField: string;
  apiEndpoint?: string;
  dependsOn?: string[];
}

// ── 模块级显示名缓存（跨组件实例共享） ──

const labelCache = new Map<string, Map<string, string>>();

function getCacheKey(params: ReferenceEditorParams): string {
  return `${params.entityTypeCode}:${params.valueField}`;
}

function getCachedLabel(params: ReferenceEditorParams, value: string): string | undefined {
  return labelCache.get(getCacheKey(params))?.get(value);
}

function setCachedLabel(params: ReferenceEditorParams, value: string, label: string): void {
  const key = getCacheKey(params);
  if (!labelCache.has(key)) labelCache.set(key, new Map());
  labelCache.get(key)!.set(value, label);
}

// ── ReferenceCellEditor ──

/**
 * AG Grid 自定义引用选择编辑器
 *
 * 配合 cellEditorPopup = true 在弹出层中渲染。
 * 从 apiEndpoint 动态加载候选实体列表，提供搜索型选择交互。
 */
const ReferenceCellEditor = forwardRef((props: ICellEditorParams, ref) => {
  const [selectedValue, setSelectedValue] = useState<string>(() => props.value ?? '');
  const { apiClient } = useSiteConfig();
  const selectRef = useRef<HTMLDivElement>(null);

  const editorParams = (props.colDef?.cellEditorParams ?? {}) as ReferenceEditorParams;
  const { entityTypeCode, displayField, valueField, apiEndpoint } = editorParams;

  useImperativeHandle(ref, () => ({
    getValue: () => selectedValue || null,
  }));

  const { data, isLoading } = useQuery({
    queryKey: ['reference-editor', entityTypeCode, apiEndpoint],
    queryFn: async () => {
      if (!apiEndpoint) return { data: [] };
      const res = await apiClient.get(apiEndpoint, { params: { pageSize: 200 } });
      return res.data;
    },
    enabled: !!apiEndpoint,
    staleTime: 30_000,
    throwOnError: false,
    retry: 1,
  });

  const items: Record<string, unknown>[] = Array.isArray(data?.data) ? data.data : [];

  // 加载完成后更新缓存
  useEffect(() => {
    for (const item of items) {
      const val = item[valueField];
      const label = item[displayField] || item.name || item.code || val;
      if (val && label) setCachedLabel(editorParams, String(val), String(label));
    }
  }, [items, valueField, displayField, editorParams]);

  return (
    <div ref={selectRef} style={{ padding: 8, minWidth: 240, background: '#fff' }}>
      <Select
        showSearch
        optionFilterProp="children"
        placeholder="搜索并选择…"
        loading={isLoading}
        notFoundContent={isLoading ? '加载中…' : '暂无数据'}
        value={selectedValue || undefined}
        onChange={(v) => setSelectedValue(v)}
        style={{ width: '100%' }}
        autoFocus
      >
        {items.map((item) => {
          const val = String(item[valueField] ?? '');
          const label = String(item[displayField] || item.name || item.code || val);
          return (
            <Select.Option key={val} value={val}>
              {label}
            </Select.Option>
          );
        })}
      </Select>
    </div>
  );
});

ReferenceCellEditor.displayName = 'ReferenceCellEditor';

export default ReferenceCellEditor;

// ── referenceCellRenderer ──

/**
 * 引用列的非编辑态渲染函数。
 * 优先从缓存取显示名；未命中时显示原始值。
 */
export function referenceCellRenderer(params: ICellRendererParams): React.ReactNode {
  const value = params.value;
  if (!value) {
    return (
      <span style={{ color: designTokens.colorTextQuaternary, fontSize: designTokens.fontSizeGrid }}>
        点击选择
      </span>
    );
  }

  const editorParams = (params.colDef?.cellEditorParams ?? {}) as ReferenceEditorParams;
  const cachedLabel = getCachedLabel(editorParams, String(value));

  return (
    <span style={{ fontSize: designTokens.fontSizeGrid }}>
      {cachedLabel || String(value)}
    </span>
  );
}
