import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction } from '@pane/web-core';
import { SUPPLIER_LEDGER_META } from '@pane-wms/shared';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { SUPPLIER_LEDGER_TYPE_MAP as ledgerTypeMap } from '@/app/wms/constants/wms-status';

export default function SupplierLedgersPage() {
  const [typeTab, setTypeTab] = useState('all');

  const actions: AgCrudAction[] = [
    {
      key: 'create',
      type: 'create',
      label: '手动录入',
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={SUPPLIER_LEDGER_META}
      columnOverrides={{
        ledgerType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = typeof value === 'string' ? value : String(value);
            const m = ledgerTypeMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
      actions={actions}
      statusTabs={{
        items: [
          { key: 'all', label: '全部' },
          { key: 'purchase_receipt', label: '采购收货' },
          { key: 'purchase_return', label: '采购退货' },
          { key: 'payment', label: '付款' },
          { key: 'adjustment', label: '调整' },
        ],
        activeKey: typeTab,
        onChange: setTypeTab,
      }}
        extraSearchParams={typeTab !== 'all' ? { ledgerType: typeTab } : undefined}
      />
    </PaneCard>
  );
}
