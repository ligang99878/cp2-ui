import { AgGridCrudPage, Tag, type AgCrudAction, useSiteConfig, CapsuleTabs } from '@pane/web-core';
import { STOCK_SNAPSHOT_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { STOCK_SNAPSHOT_TYPE_MAP as snapshotTypeMap } from '@/app/wms/constants/wms-status';

export default function StockSnapshotsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [typeTab, setTypeTab] = useState('all');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [STOCK_SNAPSHOT_META.queryKey] });

  const actions: AgCrudAction[] = [
    {
      key: 'generate-daily',
      label: '生成日快照',
      scope: 'toolbar',
      buttonType: 'primary',
      confirm: '确认为今日生成日快照？',
      onClick: async () => {
        await apiClient.post(`${STOCK_SNAPSHOT_META.apiEndpoint}/generate`, {
          snapshotType: 'daily'
        });
        invalidate();
        message.success('日快照生成成功');
      }
    },
    {
      key: 'generate-monthly',
      label: '生成月快照',
      scope: 'toolbar',
      confirm: '确认生成月快照？',
      onClick: async () => {
        await apiClient.post(`${STOCK_SNAPSHOT_META.apiEndpoint}/generate`, {
          snapshotType: 'monthly'
        });
        invalidate();
        message.success('月快照生成成功');
      }
    }
  ];

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '库存快照',
          children: (
            <AgGridCrudPage
              meta={STOCK_SNAPSHOT_META}
              columnOverrides={{
                snapshotType: {
                  cellRenderer: ({ value }: ICellRendererParams) => {
                    const v = typeof value === 'string' ? value : String(value);
                    const m = snapshotTypeMap[v];
                    return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
                  },
                },
              }}
              actions={actions}
              statusTabs={{
                items: [
                  { key: 'all', label: '全部' },
                  { key: 'daily', label: '日快照' },
                  { key: 'monthly', label: '月快照' },
                  { key: 'yearly', label: '年快照' }
                ],
                activeKey: typeTab,
                onChange: setTypeTab
              }}
              extraSearchParams={typeTab !== 'all' ? { snapshotType: typeTab } : undefined}
            />
          )
        }
      ]}
    />
  );
}
