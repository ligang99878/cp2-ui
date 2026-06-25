import { AgGridCrudPage, PaneCard, Tag } from '@pane/web-core';
import { PACKAGING_BOM_META } from '@pane-wms/shared';
import type { ICellRendererParams } from '@pane/web-core';

import { PACKAGING_BOM_TYPE_MAP as bomTypeMap } from '@/app/wms/constants/wms-status';

export default function PackagingBomsPage() {
  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
      meta={PACKAGING_BOM_META}
      columnOverrides={{
        bomType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = bomTypeMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        isHu: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as boolean;
            return v ? <Tag color="purple">HU</Tag> : <Tag color="default">-</Tag>;
          },
        },
      }}
    />
    </PaneCard>
  );
}
