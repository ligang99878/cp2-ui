import { Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Form, Select } from 'antd';
import React from 'react';

import { apiClient } from '../api-client';


interface LocalPartOption {
  id: string;
  partCode: string;
  mdgItemName: string;
  variantLabel: string;
  baseUnitName: string;
  status: string;
}

export interface LocalPartSelectedInfo {
  id: string;
  itemName: string;
  unit: string;
}

interface LocalPartSelectProps {
  name?: string;
  label?: string;
  required?: boolean;
  /** 选中后回调，返回选中物料的关键信息 */
  onSelect?: (info: LocalPartSelectedInfo) => void;
}

/**
 * 本地物料选择器
 *
 * 从后端拉取本地物料列表（仅 active 状态），支持搜索。
 * 选中后可通过 onSelect 回调获取物料名称和单位。
 */
export default function LocalPartSelect({
  name = 'localPartId',
  label = '本地物料',
  required = true,
  onSelect,
}: LocalPartSelectProps) {
  const { data: items, isLoading } = useQuery({
    queryKey: ['localParts', '__form_options__'],
    queryFn: async () => {
      const res = await apiClient.get<{ items: LocalPartOption[] } | { data: { items: LocalPartOption[] } }>(
        '/wms/local-parts?pageSize=500&status=active',
      );
      const body = res.data;
      return ('data' in body ? body.data.items : body.items) ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const options = (items ?? []).map((p) => ({
    label: `${p.mdgItemName} / ${p.variantLabel} (${p.partCode})`,
    value: p.id,
  }));

  const handleChange = (value: string) => {
    if (!onSelect || !items) return;
    const part = items.find((p) => p.id === value);
    if (part) {
      onSelect({
        id: part.id,
        itemName: `${part.mdgItemName} / ${part.variantLabel}`,
        unit: part.baseUnitName,
      });
    }
  };

  return (
    <Form.Item
      name={name}
      label={label}
      rules={required ? [{ required: true, message: `请选择${label}` }] : undefined}
    >
      <Select
        allowClear={!required}
        placeholder={`选择${label}`}
        loading={isLoading}
        options={options}
        showSearch={{ optionFilterProp: 'label' }}
        onChange={handleChange}
        notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据'}
      />
    </Form.Item>
  );
}
