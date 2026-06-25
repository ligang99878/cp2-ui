import { AgGridCrudPage, type AgCrudAction, Tag, useSiteConfig, CapsuleTabs, PaneCard } from '@pane/web-core';
import { RECEIVABLE_BILL_META } from '@pane-pane-order/shared';
import type { ICellRendererParams } from '@pane/web-core';
import { App } from 'antd';
import React, { useState, useMemo } from 'react';

const STATUS_MAP: Record<string, { color: string; label: string }> = {
  UNBILLED: { color: 'default', label: '未出账' },
  ISSUED: { color: 'blue', label: '已出账' },
  PAID: { color: 'green', label: '已付' }
};

function formatAmount(value: unknown): React.ReactNode {
  if (value === undefined || value === null) return '-';
  return Number(value).toFixed(2);
}

export default function ReceivableBillsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const [statusTab, setStatusTab] = useState('all');

  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'generate',
        label: '批量出账生成',
        scope: 'toolbar' as const,
        buttonType: 'primary' as const,
        onClick: async () => {
          await apiClient.post('/finance/receivable-bills/generate');
          message.success('批量出账生成成功');
        }
      },
      {
        key: 'issue',
        label: '出账',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'UNBILLED',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`/finance/receivable-bills/${records[0]!.id}/issue`);
          message.success('出账成功');
        }
      },
      {
        key: 'mark-paid',
        label: '标记已付',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'ISSUED',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`/finance/receivable-bills/${records[0]!.id}/mark-paid`);
          message.success('已标记为已付');
        }
      },
      {
        key: 'reversal-line',
        label: '冲红',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'ISSUED',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`/finance/receivable-bills/${records[0]!.id}/reversal-line`);
          message.success('冲红成功');
        }
      }
    ],
    [apiClient, message]
  );

  const columnOverrides = useMemo(
    () => ({
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string | undefined;
          if (!v) return '-';
          const m = STATUS_MAP[v];
          return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
        }
      },
      actualReceivable: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      receivedAmount: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      pendingAmount: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      dueDate: {
        filter: 'agDateColumnFilter'
      },
      createdAt: {
        filter: 'agDateColumnFilter'
      }
    }),
    []
  );

  const extraSearchParams = useMemo(() => (statusTab !== 'all' ? { status: statusTab } : undefined), [statusTab]);

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '应收账单',
          children: (
            <PaneCard className="panel-content">
              <AgGridCrudPage
                meta={RECEIVABLE_BILL_META}
                columnOverrides={columnOverrides}
                actions={actions}
                statusTabs={{
                  items: [
                    { key: 'all', label: '全部' },
                    { key: 'UNBILLED', label: '未出账' },
                    { key: 'ISSUED', label: '已出账' },
                    { key: 'PAID', label: '已付' }
                  ],
                  activeKey: statusTab,
                  onChange: setStatusTab
                }}
                extraSearchParams={extraSearchParams}
              />
            </PaneCard>
          )
        }
      ]}
    />
  );
}
