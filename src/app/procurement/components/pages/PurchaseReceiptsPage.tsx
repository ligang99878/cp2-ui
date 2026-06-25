import { AgGridCrudPage, Tag, type AgCrudAction, useSiteConfig, CapsuleTabs } from '@pane/web-core';
import { PURCHASE_RECEIPT_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { PURCHASE_RECEIPT_STATUS_MAP as statusMap } from '@/app/procurement/constants/procurement-status';

const columnOverrides = {
  status: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      const m = statusMap[v];
      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
    }
  }
};

export default function PurchaseReceiptsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [PURCHASE_RECEIPT_META.queryKey]
    });

  const actions: AgCrudAction[] = useMemo(
    () => [
      { key: 'create', type: 'create', label: '新建' },
      {
        key: 'edit',
        type: 'edit',
        label: '编辑',
        scope: 'row',
        hidden: (r: Record<string, unknown>) => r.status !== 'pending'
      },
      {
        key: 'complete',
        label: '完成收货',
        scope: 'row',
        hidden: (r: Record<string, unknown>) => r.status !== 'pending' && r.status !== 'inspecting',
        confirm: '确认完成收货？将回写采购订单到货率并创建入库单。',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`${PURCHASE_RECEIPT_META.apiEndpoint}/${records[0]!.id}/complete`);
          invalidate();
          message.success('收货已完成');
        }
      },
      {
        key: 'delete',
        type: 'delete',
        label: '取消',
        hidden: (r: Record<string, unknown>) => r.status !== 'pending'
      }
    ],
    [apiClient, message, invalidate]
  );

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '采购收货单',
          children: (
            <AgGridCrudPage meta={PURCHASE_RECEIPT_META} columnOverrides={columnOverrides} actions={actions} />
          )
        }
      ]}
    />
  );
}
