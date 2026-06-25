import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction } from '@pane/web-core';
import { PKG_DELIVERY_CONFIRMATION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import CostPostingDrawer, { type CostPostingContext } from '../CostPostingDrawer';

import { PKG_DELIVERY_CONFIRMATION_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';


export default function PkgDeliveryConfirmationsPage() {
  const queryClient = useQueryClient();
  const [costDrawerOpen, setCostDrawerOpen] = useState(false);
  const [costContext, setCostContext] = useState<CostPostingContext>({
    sourceType: 'delivery',
  });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建签收单' },
    {
      key: 'postCost',
      label: '入账',
      scope: 'row',
      hidden: (r) => r.overallStatus !== 'accepted' && r.overallStatus !== 'partial',
      onClick: (records) => {
        const record = records[0];
        setCostContext({
          sourceType: 'delivery',
          shippingOrderId: record!.shippingOrderId as string,
          sourceLabel: (record!.confirmCode as string) || '',
        });
        setCostDrawerOpen(true);
      },
    },
  ];

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage
          meta={PKG_DELIVERY_CONFIRMATION_META}
        columnOverrides={{
          overallStatus: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = statusMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
        }}
          actions={actions}
        />
      </PaneCard>
      <CostPostingDrawer
        open={costDrawerOpen}
        onClose={() => setCostDrawerOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['shippingCostRecords'] })}
        context={costContext}
      />
    </>
  );
}