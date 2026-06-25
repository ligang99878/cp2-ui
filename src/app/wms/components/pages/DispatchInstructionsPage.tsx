import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, useTabStore, designTokens } from '@pane/web-core';

import { DISPATCH_INSTRUCTION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App, Progress } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import {
  DISPATCH_INSTRUCTION_STATUS_MAP as statusMap,
  DISPATCH_INSTRUCTION_PRIORITY_MAP as priorityMap,
} from '@/app/wms/constants/wms-status';



export default function DispatchInstructionsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const openTab = useTabStore((s) => s.openTab);
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [DISPATCH_INSTRUCTION_META.queryKey],
    });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '接收指令' },
    {
      key: 'edit',
      type: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'received',
    },
    {
      key: 'cancel',
      label: '取消',
      scope: 'row',
      danger: true,
      hidden: (r) => r.status !== 'received' && r.status !== 'planning',
      confirm: '确认取消此发货指令？',
      onClick: async (records) => {
        await apiClient.post(
          `${DISPATCH_INSTRUCTION_META.apiEndpoint}/${records[0]!.id}/cancel`,
        );
        invalidate();
        message.success('已取消');
      },
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={DISPATCH_INSTRUCTION_META}
        columnOverrides={{
        status: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = statusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        priority: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = priorityMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        paymentConfirmed: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as boolean;
            return v ? (
              <Tag color="green">已确认</Tag>
            ) : (
              <Tag color="default">未确认</Tag>
            );
          },
        },
        shippedQuantity: {
          cellRenderer: ({ value, data }: ICellRendererParams) => {
            const record = data as Record<string, unknown>;
            const shipped = Number(value) || 0;
            const total = Number(record.totalQuantity) || 0;
            if (total === 0) return <span>{shipped}</span>;
            const percent = Math.round((shipped / total) * 100);
            return (
              <Progress
                percent={percent}
                size="small"
                format={() => `${shipped}/${total}`}
                strokeColor={percent >= 100 ? designTokens.supportSuccess : undefined}
              />
            );
          },
        },
      }}
      actions={actions}
      onRowClick={(record) => {
        openTab({
          key: `dispatch-instructions:detail:${record.id}`,
          label: `发货指令 ${record.dispatchCode}`,
          componentKey: 'DispatchInstructionDetailPage',
          params: { id: record.id as string },
        });
      }}
      statusTabs={{
        items: [
          { key: 'all', label: '全部' },
          { key: 'received', label: '已接收' },
          { key: 'planning', label: '计划中' },
          { key: 'partially_shipped', label: '部分发货' },
          { key: 'completed', label: '已完成' },
        ],
        activeKey: statusTab,
        onChange: setStatusTab,
      }}
        extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
      />
    </PaneCard>
  );
}
