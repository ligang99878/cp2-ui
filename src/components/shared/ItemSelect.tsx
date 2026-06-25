import { Spin, useSiteConfig } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Form, Select } from 'antd';
import React from 'react';

interface ItemOption {
  id: string;
  code: string;
  name: string;
}

interface ItemSelectProps {
  name?: string;
  label?: string;
  required?: boolean;
  /** 选中物料后的回调，携带 code/name 信息（callback after selecting an item） */
  onItemSelected?: (item: ItemOption | null) => void;
}

/**
 * 物料选择器（Item Select）
 *
 * 从 /api/items 拉取物料列表供选择，支持搜索过滤。
 * 用于 SKU 创建表单中的"所属物料"字段。
 */
export default function ItemSelect({
  name = 'itemId',
  label = '所属物料',
  required = true,
  onItemSelected,
}: ItemSelectProps) {
  const { apiClient: api } = useSiteConfig();

  const { data: items, isLoading } = useQuery({
    queryKey: ['items', '__form_options__'],
    queryFn: async () => {
      const res = await api.get<{ data: ItemOption[] }>('/api/items', {
        params: { pageSize: 200, publishStatus: 'PUBLISHED' },
      });
      return res.data?.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const options = (items ?? []).map((item: ItemOption) => ({
    label: `[${item.code}] ${item.name}`,
    value: item.id,
  }));

  const handleChange = (value: string) => {
    if (!onItemSelected) return;
    const matched = (items ?? []).find((item: ItemOption) => item.id === value);
    onItemSelected(matched ?? null);
  };

  return (
    <Form.Item
      name={name}
      label={label}
      rules={required ? [{ required: true, message: `请选择${label}` }] : undefined}
    >
      <Select
        allowClear={!required}
        placeholder={`搜索并选择${label}`}
        loading={isLoading}
        options={options}
        showSearch={{ optionFilterProp: 'label' }}
        onChange={handleChange}
        notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据'}
      />
    </Form.Item>
  );
}
