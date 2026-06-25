import { AgGridCrudPage, PaneCard, type AgCrudAction, Tag } from '@pane/web-core';
import { SAMPLE_META } from '@pane-pane-order/shared';
import type { ICellRendererParams } from '@pane/web-core';
import React from 'react';

const actions: AgCrudAction[] = [
  { key: 'create', type: 'create', label: '新建' },
  { key: 'edit', type: 'edit', label: '编辑', scope: 'toolbar' },
  { key: 'delete', type: 'delete', label: '删除' },
];

export default function SamplesPage() {
  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={SAMPLE_META}
        actions={actions}
        columnOverrides={{
          status: {
            cellRenderer: (params: ICellRendererParams) => {
              const v = params.value;
              return (
                <Tag color={v === 'active' ? 'green' : 'default'}>
                  {v === 'active' ? '启用' : '禁用'}
                </Tag>
              );
            },
          },
        }}
      />
    </PaneCard>
  );
}
