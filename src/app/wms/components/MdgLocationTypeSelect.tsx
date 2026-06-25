import { Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Form, Select } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import { mdmApi } from '../mdm-api';


/**
 * MDM 存储位置类型选择器
 *
 * 从 MDM 拉取位置类型列表，选择后同时设置 warehouseType（ID）和 warehouseTypeName（名称）。
 * 用于 CrudListPage 的 formOverrides。
 */
export default function MdgLocationTypeSelect() {
  // useFormInstance 在缺失 Form 上下文时返回 undefined（runtime），TS 默认类型为非空，
  // 这里显式断言为可空（nullable），并以可选链（optional chaining）保护后续调用，
  // 避免组件在 Form Context 建立前被渲染时报错或触发 antd 警告。
  const form: FormInstance | undefined = Form.useFormInstance();

  const { data: types, isLoading } = useQuery({
    queryKey: ['mdm', 'location-types', '__form_options__'],
    queryFn: () => mdmApi.getLocationTypes({ pageSize: 200 }),
    staleTime: 5 * 60 * 1000,
  });

  const options = (types?.data ?? [])
    .filter((t) => t.isActive)
    .map((t) => ({ label: t.name, value: t.id }));

  const handleChange = (typeId: string | undefined) => {
    if (!typeId) {
      form?.setFieldValue('warehouseTypeName', undefined);
      return;
    }
    const selected = types?.data?.find((t) => t.id === typeId);
    form?.setFieldValue('warehouseTypeName', selected?.name ?? '');
  };

  return (
    <Form.Item name="warehouseType" label="仓库类型">
      <Select
        allowClear
        placeholder="选择仓库类型"
        loading={isLoading}
        options={options}
        showSearch={{ optionFilterProp: 'label' }}
        notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据'}
        onChange={handleChange}
      />
    </Form.Item>
  );
}
