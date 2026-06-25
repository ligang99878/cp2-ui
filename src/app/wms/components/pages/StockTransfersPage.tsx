import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig } from '@pane/web-core';
import { STOCK_TRANSFER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import StorageLocationSelect from '../StorageLocationSelect';

import { STOCK_TRANSFER_STATUS_MAP as statusMap, STOCK_TRANSFER_TYPE_MAP as transferTypeMap } from '@/app/wms/constants/wms-status';

export default function StockTransfersPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [STOCK_TRANSFER_META.queryKey] });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建' },
    {
      key: 'edit',
      type: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'draft' && r.status !== 'rejected',
    },
    {
      key: 'submit',
      label: '提交',
      scope: 'both',
      hidden: (r) => r.status !== 'draft',
      confirm: '确认提交此调拨单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${STOCK_TRANSFER_META.apiEndpoint}/${r.id}/submit`,
          );
        }
        invalidate();
        message.success(`已提交 ${records.length} 条调拨单`);
      },
    },
    {
      key: 'approve',
      label: '审批通过',
      scope: 'both',
      hidden: (r) => r.status !== 'pending_approval',
      confirm: '确认审批通过？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${STOCK_TRANSFER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'approve' },
          );
        }
        invalidate();
        message.success(`已审批 ${records.length} 条调拨单`);
      },
    },
    {
      key: 'reject',
      label: '驳回',
      scope: 'both',
      danger: true,
      hidden: (r) => r.status !== 'pending_approval',
      confirm: '确认驳回此调拨单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${STOCK_TRANSFER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'reject' },
          );
        }
        invalidate();
        message.success(`已驳回 ${records.length} 条调拨单`);
      },
    },
    {
      key: 'receive',
      label: '确认收货',
      scope: 'row',
      hidden: (r) => r.status !== 'shipping',
      confirm: '确认已收到此调拨单的货物？',
      onClick: async (records) => {
        await apiClient.post(
          `${STOCK_TRANSFER_META.apiEndpoint}/${records[0]!.id}/receive`,
        );
        invalidate();
        message.success('收货成功');
      },
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      hidden: (r) => r.status !== 'draft',
    },
  ];

  const defaultCreateValues = useMemo(() => ({ transferDate: dayjs() }), []);

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={STOCK_TRANSFER_META}
      columnOverrides={{
        transferType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = transferTypeMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        status: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = statusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
      actions={actions}
      defaultCreateValues={defaultCreateValues}
      createFormItems={
        <>
          <StorageLocationSelect name="fromWarehouseId" label="源仓库" />
          <StorageLocationSelect name="toWarehouseId" label="目标仓库" />
        </>
      }
      statusTabs={{
        items: [
          { key: 'all', label: '全部' },
          { key: 'draft', label: '草稿' },
          { key: 'pending_approval', label: '待审批' },
          { key: 'shipping', label: '运输中' },
          { key: 'effective', label: '已生效' },
        ],
        activeKey: statusTab,
        onChange: setStatusTab,
      }}
        extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
      />
    </PaneCard>
  );
}
