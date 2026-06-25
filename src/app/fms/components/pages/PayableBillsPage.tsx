import { AgGridCrudPage, type AgCrudAction, Tag, useSiteConfig, CapsuleTabs, PaneCard } from '@pane/web-core';
import { PAYABLE_BILL_META } from '@pane-wms/shared';
import type { ICellRendererParams } from '@pane/web-core';
import { App } from 'antd';
import React, { useState, useMemo } from 'react';

const STATUS_MAP: Record<string, { color: string; label: string }> = {
  PENDING: { color: 'default', label: '待确认' },
  CONFIRMED: { color: 'blue', label: '已确认' },
  SETTLING: { color: 'orange', label: '结算中' },
  SETTLED: { color: 'green', label: '已结清' }
};

function formatAmount(value: unknown): React.ReactNode {
  if (value === undefined || value === null) return '-';
  return Number(value).toFixed(2);
}

export default function PayableBillsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const [statusTab, setStatusTab] = useState('all');

  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'generate',
        label: '生成月度账单',
        scope: 'toolbar' as const,
        buttonType: 'primary' as const,
        onClick: async () => {
          const now = new Date();
          const billMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          await apiClient.post('/finance/payable-bills/generate', {
            billMonth
          });
          message.success('月度账单生成成功');
        }
      },
      {
        key: 'confirm',
        label: '确认',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'PENDING',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`/finance/payable-bills/${records[0]!.id}/confirm`);
          message.success('账单已确认');
        }
      },
      {
        key: 'bad-debt',
        label: '标记坏账',
        scope: 'row' as const,
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`/finance/payable-bills/${records[0]!.id}/bad-debt`);
          message.success('已标记为坏账');
        }
      },
      {
        key: 'payment',
        label: '付款核销',
        scope: 'row' as const,
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post('/finance/payable-bills/payment', {
            billId: records[0]!.id
          });
          message.success('付款核销成功');
        }
      }
    ],
    [apiClient, message]
  );

  const columnOverrides = useMemo(
    () => ({
      billMonth: {
        cellRenderer: (params: ICellRendererParams) => {
          if (!params.value) return '-';
          const v = String(params.value);
          if (/^\d{4}-\d{2}$/.test(v)) return v;
          return v;
        }
      },
      actualPayable: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      paidAmount: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      pendingAmount: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string | undefined;
          if (!v) return '-';
          const m = STATUS_MAP[v];
          return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
        }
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
          label: '应付账单',
          children: (
            <PaneCard className="panel-content">
              <AgGridCrudPage
                meta={PAYABLE_BILL_META}
                columnOverrides={columnOverrides}
                actions={actions}
                statusTabs={{
                  items: [
                    { key: 'all', label: '全部' },
                    { key: 'PENDING', label: '待确认' },
                    { key: 'CONFIRMED', label: '已确认' },
                    { key: 'SETTLING', label: '结算中' },
                    { key: 'SETTLED', label: '已结清' }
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
