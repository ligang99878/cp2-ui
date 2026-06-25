import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, useTabStore } from '@pane/web-core';
import { LOCAL_PART_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App, Form, Input, InputNumber, Select } from 'antd';
import React from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import StorageLocationSelect from '../StorageLocationSelect';

import { LOCAL_PART_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

export default function LocalPartsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const openTab = useTabStore((s) => s.openTab);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [LOCAL_PART_META.queryKey] });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建' },
    { key: 'edit', type: 'edit', label: '编辑', scope: 'toolbar' },
    {
      key: 'toggle-status',
      label: '启用/禁用',
      scope: 'row',
      confirm: (records) =>
        records[0]!.status === 'active'
          ? '确认停用此物料？'
          : '确认启用此物料？',
      onClick: async (records) => {
        const newStatus =
          records[0]!.status === 'active' ? 'disabled' : 'active';
        await apiClient.patch(
          `${LOCAL_PART_META.apiEndpoint}/${records[0]!.id}`,
          { status: newStatus },
        );
        invalidate();
        message.success(newStatus === 'active' ? '已启用' : '已停用');
      },
    },
    { key: 'delete', type: 'delete', label: '删除' },
    {
      key: 'quick-inbound',
      label: '添加入库单',
      scope: 'toolbar',
      hidden: (r) => r.status !== 'active',
      onClick: (records) => {
        const prefillItems = records.map((r) => ({
          localPartId: r.id,
          itemName: r.mdgItemName || r.itemName,
          unit: r.unit,
        }));
        openTab({
          key: `inbound-orders:detail:NEW:${Date.now()}`,
          label: '新建入库单',
          componentKey: 'InboundOrderDetailPage',
          params: {
            id: 'NEW',
            prefill: JSON.stringify(prefillItems),
          },
        });
      },
    },
  ];

  const createFormItems = (
    <>
      <Form.Item name="mdgItemId" label="MDG物料ID" rules={[{ required: true, message: '请输入MDG物料ID' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="mdgItemCode" label="MDG物料编码">
        <Input />
      </Form.Item>
      <Form.Item name="mdgItemName" label="物料名称">
        <Input />
      </Form.Item>
      <Form.Item name="mdgCategoryId" label="MDG分类ID">
        <Input />
      </Form.Item>
      <Form.Item name="mdgCategoryName" label="分类">
        <Input />
      </Form.Item>
      <Form.Item name="variantLabel" label="变体标签" rules={[{ required: true, message: '请输入变体标签' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="variantAttributes" label="变体属性">
        <Input.TextArea placeholder='JSON格式，如 {"color":"red","size":"L"}' />
      </Form.Item>
      <Form.Item name="baseUnitId" label="基本单位ID" rules={[{ required: true, message: '请输入基本计量单位ID' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="baseUnitName" label="基本单位" rules={[{ required: true, message: '请输入基本计量单位名称' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="status" label="状态">
        <Select options={[{ label: '启用', value: 'active' }, { label: '停用', value: 'disabled' }]} />
      </Form.Item>
      <Form.Item name="safetyStock" label="安全库存">
        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="maxStock" label="最大库存">
        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="leadTimeDays" label="采购提前期(天)">
        <InputNumber min={0} precision={0} style={{ width: '100%' }} />
      </Form.Item>
      <StorageLocationSelect name="defaultLocationId" label="默认存储位置" required={false} />
      <Form.Item name="barcode" label="条码">
        <Input />
      </Form.Item>
      <Form.Item name="sortOrder" label="排序号">
        <InputNumber min={0} precision={0} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="remarks" label="备注">
        <Input.TextArea />
      </Form.Item>
    </>
  );

  const editFormItems = (
    <>
      <Form.Item name="mdgItemCode" label="MDG物料编码">
        <Input />
      </Form.Item>
      <Form.Item name="mdgItemName" label="物料名称">
        <Input />
      </Form.Item>
      <Form.Item name="mdgCategoryId" label="MDG分类ID">
        <Input />
      </Form.Item>
      <Form.Item name="mdgCategoryName" label="分类">
        <Input />
      </Form.Item>
      <Form.Item name="variantLabel" label="变体标签" rules={[{ required: true, message: '请输入变体标签' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="variantAttributes" label="变体属性">
        <Input.TextArea placeholder='JSON格式，如 {"color":"red","size":"L"}' />
      </Form.Item>
      <Form.Item name="baseUnitId" label="基本单位ID" rules={[{ required: true, message: '请输入基本计量单位ID' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="baseUnitName" label="基本单位" rules={[{ required: true, message: '请输入基本计量单位名称' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="status" label="状态">
        <Select options={[{ label: '启用', value: 'active' }, { label: '停用', value: 'disabled' }]} />
      </Form.Item>
      <Form.Item name="safetyStock" label="安全库存">
        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="maxStock" label="最大库存">
        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="leadTimeDays" label="采购提前期(天)">
        <InputNumber min={0} precision={0} style={{ width: '100%' }} />
      </Form.Item>
      <StorageLocationSelect name="defaultLocationId" label="默认存储位置" required={false} />
      <Form.Item name="barcode" label="条码">
        <Input />
      </Form.Item>
      <Form.Item name="sortOrder" label="排序号">
        <InputNumber min={0} precision={0} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="remarks" label="备注">
        <Input.TextArea />
      </Form.Item>
    </>
  );

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={LOCAL_PART_META}
      columnOverrides={{
        status: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = statusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
      actions={actions}
      createFormItems={createFormItems}
        editFormItems={editFormItems}
      />
    </PaneCard>
  );
}
