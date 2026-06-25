import { Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Form, Select } from 'antd';
import React from 'react';

import { mdmApiClient } from '../api-client';


interface StorageLocationOption {
  id: string;
  code: string;
  name: string;
  typeId: string;
  status: string;
}

interface StorageLocationSelectProps {
  name?: string;
  label?: string;
  required?: boolean;
  /** 指定 MDM 类型ID 过滤节点（可选） */
  typeId?: string;
}

/**
 * 存储位置选择器
 *
 * 从后端拉取存储位置列表。可通过 typeId 过滤特定类型的节点。
 * 不指定 typeId 时默认加载所有顶级节点（仓库）。
 */
export default function StorageLocationSelect({
  name = 'warehouseId',
  label = '仓库',
  required = true,
  typeId,
}: StorageLocationSelectProps) {
  const endpoint = typeId
    ? `/storage-locations/by-type?typeId=${typeId}`
    : '/storage-locations/roots';

  const { data: items, isLoading } = useQuery({
    queryKey: ['storageLocations', typeId ? `type-${typeId}` : 'roots', '__form_options__'],
    queryFn: async () => {
      try {
        const res = await mdmApiClient.get<StorageLocationOption[]>(endpoint);
        return res.data;
      } catch {
        // Graceful degradation: return empty list to prevent page crash
        return [] satisfies StorageLocationOption[];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const options = (items ?? [])
    .filter((w: StorageLocationOption) => w.status === 'active')
    .map((w: StorageLocationOption) => ({
      label: `${w.name}（${w.code}）`,
      value: w.id,
    }));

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
        notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据'}
      />
    </Form.Item>
  );
}
