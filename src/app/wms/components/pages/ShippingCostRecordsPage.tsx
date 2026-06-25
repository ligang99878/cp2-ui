import { AgGridCrudPage, PaneCard, Tag } from '@pane/web-core';
import { SHIPPING_COST_RECORD_META } from '@pane-wms/shared';
import type { ICellRendererParams } from '@pane/web-core';

import {
  SHIPPING_COST_RECORD_SOURCE_TYPE_MAP as sourceTypeMap,
  SHIPPING_COST_RECORD_SETTLEMENT_STATUS_MAP as settlementStatusMap,
} from '@/app/wms/constants/wms-status';

export default function ShippingCostRecordsPage() {
  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
      meta={SHIPPING_COST_RECORD_META}
      columnOverrides={{
        sourceType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = sourceTypeMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        settlementStatus: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = settlementStatusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
    />
    </PaneCard>
  );
}
