import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig } from '@pane/web-core';
import { PAYABLE_BILL_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { PAYABLE_BILL_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

export default function PayableBillsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [PAYABLE_BILL_META.queryKey] });

  const actions: AgCrudAction[] = [
    {
      key: 'generate',
      label: '生成账单',
      scope: 'toolbar',
      buttonType: 'primary',
      onClick: async () => {
        const now = new Date();
        const billMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        await apiClient.post(`${PAYABLE_BILL_META.apiEndpoint}/generate`, { billMonth });
        invalidate();
        message.success('账单生成成功');
      },
    },
    {
      key: 'confirm',
      label: '确认',
      scope: 'row',
      hidden: (r) => r.status !== 'unbilled',
      confirm: '确认出账？',
      onClick: async (records) => {
        await apiClient.post(`${PAYABLE_BILL_META.apiEndpoint}/${records[0]!.id}/confirm`);
        invalidate();
        message.success('账单已确认');
      },
    },
    {
      key: 'bad-debt',
      label: '标记坏账',
      scope: 'row',
      hidden: (r) => r.isBadDebt === true,
      confirm: '确认标记为坏账？标记后该账单不参与核销。',
      onClick: async (records) => {
        await apiClient.post(`${PAYABLE_BILL_META.apiEndpoint}/${records[0]!.id}/bad-debt`, {
          isBadDebt: true,
        });
        invalidate();
        message.success('已标记为坏账');
      },
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={PAYABLE_BILL_META}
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
      statusTabs={{
        items: [
          { key: 'all', label: '全部' },
          { key: 'unbilled', label: '未出账' },
          { key: 'confirmed', label: '已确认' },
          { key: 'settling', label: '结算中' },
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
