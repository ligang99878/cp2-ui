import { AgGridCrudPage, type AgCrudAction, Tag, CapsuleTabs, PaneCard } from '@pane/web-core';
import { SUPPLIER_LEDGER_META } from '@pane-wms/shared';
import type { ICellRendererParams } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useMemo } from 'react';

const LEDGER_TYPE_MAP: Record<string, { color: string; label: string }> = {
  purchase_receipt: { color: 'blue', label: '采购收货' },
  purchase_return: { color: 'orange', label: '采购退货' },
  payment: { color: 'green', label: '付款' },
  adjustment: { color: 'purple', label: '调整' }
};

function formatAmount(value: unknown): React.ReactNode {
  if (value === undefined || value === null) return '-';
  return Number(value).toFixed(2);
}

export default function SupplierLedgersPage() {
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        type: 'create',
        label: '新建流水'
      }
    ],
    []
  );

  const columnOverrides = useMemo(
    () => ({
      ledgerType: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string | undefined;
          if (!v) return '-';
          const m = LEDGER_TYPE_MAP[v];
          return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
        }
      },
      amount: {
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => formatAmount(params.value)
      },
      businessDate: {
        filter: 'agDateColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          if (!params.value) return '-';
          return dayjs(params.value as string).format('YYYY-MM-DD');
        }
      },
      createdAt: {
        filter: 'agDateColumnFilter'
      }
    }),
    []
  );

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '供应商流水',
          children: (
            <PaneCard className="panel-content">
              <AgGridCrudPage meta={SUPPLIER_LEDGER_META} columnOverrides={columnOverrides} actions={actions} />
            </PaneCard>
          )
        }
      ]}
    />
  );
}
