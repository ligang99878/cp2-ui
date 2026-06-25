import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction } from '@pane/web-core';
import { PACKAGING_RECORD_META } from '@pane-wms/shared';
import React from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import {
  PACKAGING_RECORD_PROCESS_STATUS_MAP as processStatusMap,
  PACKAGING_RECORD_LIFECYCLE_STATUS_MAP as lifecycleStatusMap,
} from '@/app/wms/constants/wms-status';

export default function PackagingRecordsPage() {
  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
      meta={PACKAGING_RECORD_META}
      columnOverrides={{
        processStatus: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = processStatusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        lifecycleStatus: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = lifecycleStatusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
    />
    </PaneCard>
  );
}
