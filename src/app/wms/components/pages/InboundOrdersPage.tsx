import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, useTabStore } from '@pane/web-core';
import { INBOUND_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import {
  INBOUND_ORDER_STATUS_MAP as statusMap,
  INBOUND_TYPE_MAP as inboundTypeMap,
} from '@/app/wms/constants/wms-status';

export default function InboundOrdersPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const openTab = useTabStore((s) => s.openTab);
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [INBOUND_ORDER_META.queryKey] });

  const actions: AgCrudAction[] = [
    {
      key: 'create',
      type: 'create',
      label: '新建',
      onClick: () => {
        openTab({
          key: 'inbound-orders:detail:NEW',
          label: '新建入库单',
          componentKey: 'InboundOrderDetailPage',
          params: { id: 'NEW' },
        });
      },
    },
    {
      key: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'draft' && r.status !== 'rejected',
      onClick: (records) => {
        const r = records[0];
        openTab({
          key: `inbound-orders:detail:${r!.id}`,
          label: '入库单详情',
          componentKey: 'InboundOrderDetailPage',
          params: { id: String(r!.id) },
        });
      },
    },
    {
      key: 'submit',
      label: '提交',
      scope: 'both',
      hidden: (r) => r.status !== 'draft',
      confirm: '确认提交此入库单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${INBOUND_ORDER_META.apiEndpoint}/${r.id}/submit`,
          );
        }
        await invalidate();
        message.success(`已提交 ${records.length} 条入库单`);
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
            `${INBOUND_ORDER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'approve' },
          );
        }
        await invalidate();
        message.success(`已审批 ${records.length} 条入库单`);
      },
    },
    {
      key: 'reject',
      label: '驳回',
      scope: 'both',
      danger: true,
      hidden: (r) => r.status !== 'pending_approval',
      confirm: '确认驳回？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${INBOUND_ORDER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'reject' },
          );
        }
        await invalidate();
        message.success(`已驳回 ${records.length} 条入库单`);
      },
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      hidden: (r) => r.status !== 'draft',
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={INBOUND_ORDER_META}
      columnOverrides={{
        inboundType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = inboundTypeMap[v];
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
      statusTabs={{
        items: [
          { key: 'all', label: '全部' },
          { key: 'draft', label: '草稿' },
          { key: 'pending_approval', label: '待审批' },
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
