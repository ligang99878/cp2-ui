import { AgGridCrudPage, Tag, type AgCrudAction, useSiteConfig, CapsuleTabs } from '@pane/web-core';
import { PURCHASE_RETURN_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState, useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import {
  PURCHASE_RETURN_STATUS_MAP as statusMap,
  PURCHASE_RETURN_TYPE_MAP as returnTypeMap
} from '@/app/procurement/constants/procurement-status';

const columnOverrides = {
  status: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      const m = statusMap[v];
      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
    }
  },
  returnType: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      const m = returnTypeMap[v];
      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
    }
  }
};

export default function PurchaseReturnsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [PURCHASE_RETURN_META.queryKey]
    });

  const actions: AgCrudAction[] = useMemo(
    () => [
      { key: 'create', type: 'create', label: '新建' },
      {
        key: 'edit',
        type: 'edit',
        label: '编辑',
        scope: 'row',
        hidden: (r: Record<string, unknown>) => r.status !== 'draft' && r.status !== 'rejected'
      },
      {
        key: 'submit',
        label: '提交',
        scope: 'both',
        hidden: (r: Record<string, unknown>) => r.status !== 'draft',
        confirm: '确认提交此退货单？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_RETURN_META.apiEndpoint}/${r.id}/submit`);
          }
          invalidate();
          message.success(`已提交 ${records.length} 条退货单`);
        }
      },
      {
        key: 'approve',
        label: '审批通过',
        scope: 'both',
        hidden: (r: Record<string, unknown>) => r.status !== 'submitted',
        confirm: '确认审批通过？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_RETURN_META.apiEndpoint}/${r.id}/approve`, { action: 'approve' });
          }
          invalidate();
          message.success(`已审批 ${records.length} 条退货单`);
        }
      },
      {
        key: 'reject',
        label: '驳回',
        scope: 'both',
        danger: true,
        hidden: (r: Record<string, unknown>) => r.status !== 'submitted',
        confirm: '确认驳回此退货单？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_RETURN_META.apiEndpoint}/${r.id}/approve`, { action: 'reject' });
          }
          invalidate();
          message.success(`已驳回 ${records.length} 条退货单`);
        }
      },
      {
        key: 'delete',
        type: 'delete',
        label: '删除',
        hidden: (r: Record<string, unknown>) => r.status !== 'draft'
      }
    ],
    [apiClient, message, invalidate]
  );

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '采购退货',
          children: (
            <AgGridCrudPage
              meta={PURCHASE_RETURN_META}
              columnOverrides={columnOverrides}
              actions={actions}
              statusTabs={{
                items: [
                  { key: 'all', label: '全部' },
                  { key: 'draft', label: '草稿' },
                  { key: 'submitted', label: '待审批' },
                  { key: 'approved', label: '已批准' },
                  { key: 'completed', label: '已完成' }
                ],
                activeKey: statusTab,
                onChange: setStatusTab
              }}
              extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
            />
          )
        }
      ]}
    />
  );
}
