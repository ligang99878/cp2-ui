import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useTabStore } from '@pane/web-core';
import { SHIPPING_ORDER_META } from '@pane-wms/shared';
import React from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import styles from './ShippingOrdersListPage.module.css';

import { SHIPPING_ORDER_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

export default function ShippingOrdersPage() {
  const openTab = useTabStore((s) => s.openTab);

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建发运单' },
    {
      key: 'sign-off',
      label: '签收登记',
      scope: 'row',
      hidden: (r) => r.status !== 'shipped',
      onClick: (records) => {
        const r = records[0];
        openTab({
          key: `delivery-confirmations:detail:${r!.id}`,
          label: `签收确认 ${r!.shipCode || ''}`,
          componentKey: 'PkgDeliveryConfirmationDetailPage',
          params: { shippingOrderId: r!.id as string },
        });
      },
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={SHIPPING_ORDER_META}
      columnOverrides={{
        shipCode: {
          cellRenderer: ({ value }: ICellRendererParams) => (
            <a className={styles.colored}>{value as string}</a>
          ),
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
          key: `shipping-orders:detail:${record.id}`,
          label: `发运单 ${record.shipCode || ''}`,
          componentKey: 'ShippingOrderDetailPage',
          params: { id: record.id as string },
        });
        }}
      />
    </PaneCard>
  );
}
