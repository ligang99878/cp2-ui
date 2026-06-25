import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, useTabStore } from '@pane/web-core';
import { OUTBOUND_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import {
  OUTBOUND_ORDER_STATUS_MAP as statusMap,
  OUTBOUND_TYPE_MAP as outboundTypeMap,
} from '@/app/wms/constants/wms-status';

export default function OutboundOrdersPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const openTab = useTabStore((s) => s.openTab);
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [OUTBOUND_ORDER_META.queryKey] });

  const actions: AgCrudAction[] = [
    {
      key: 'create',
      type: 'create',
      label: '新建',
      onClick: () => {
        openTab({
          key: 'outbound-orders:detail:NEW',
          label: '新建出库单',
          componentKey: 'OutboundOrderDetailPage',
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
          key: `outbound-orders:detail:${r!.id}`,
          label: `出库单 ${r!.outboundCode}`,
          componentKey: 'OutboundOrderDetailPage',
          params: { id: r!.id as string },
        });
      },
    },
    {
      key: 'submit',
      label: '提交',
      scope: 'both',
      hidden: (r) => r.status !== 'draft',
      confirm: '确认提交此出库单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${OUTBOUND_ORDER_META.apiEndpoint}/${r.id}/submit`,
          );
        }
        invalidate();
        message.success(`已提交 ${records.length} 条出库单`);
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
            `${OUTBOUND_ORDER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'approve' },
          );
        }
        invalidate();
        message.success(`已审批 ${records.length} 条出库单`);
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
            `${OUTBOUND_ORDER_META.apiEndpoint}/${r.id}/approve`,
            { action: 'reject' },
          );
        }
        invalidate();
        message.success(`已驳回 ${records.length} 条出库单`);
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
        meta={OUTBOUND_ORDER_META}
      columnOverrides={{
        outboundType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = outboundTypeMap[v];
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
      onRowClick={(record) => {
        openTab({
          key: `outbound-orders:detail:${record.id}`,
          label: `出库单 ${record.outboundCode}`,
          componentKey: 'OutboundOrderDetailPage',
          params: { id: record.id as string },
        });
      }}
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
