import { Input } from 'antd';
import React from 'react';

interface SchemaReferenceFieldProps {
  entityType: string;
  fieldCode: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  onSelectItem?: (item: Record<string, unknown> | null) => void;
  context?: Record<string, string | null | undefined>;
  disabled?: boolean;
  inline?: boolean;
  title?: string;
  placeholder?: string;
  halfWidth?: boolean;
}

/**
 * 引用字段选择器 — 简化版
 *
 * 原始实现依赖已废弃的元模型引擎（meta-modeling / property-schema-registry）。
 * 当前为过渡 stub，仅展示/编辑原始值。
 * TODO: 基于物理表模型重新实现引用选择器。
 */
export function SchemaReferenceField({
  value,
  onChange,
  disabled,
  placeholder,
  halfWidth,
}: SchemaReferenceFieldProps) {
  return (
    <Input
      size="small"
      style={halfWidth ? { width: '50%' } : undefined}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      disabled={disabled}
      placeholder={placeholder ?? '输入引用值'}
    />
  );
}
