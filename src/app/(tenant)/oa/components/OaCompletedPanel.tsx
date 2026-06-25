;
import { AgGridCrudPage, Tag, PaneCard } from '@pane/web-core';
import React from 'react';

import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { useMyCompletedTasksQuery, type FlowTaskSummary } from '@/hooks/useWorkflowQueries';

/** 审批动作文案 */
const ACTION_LABEL: Record<string, string> = {
  APPROVE: '通过',
  REJECT: '驳回',
  DELEGATE: '转办',
};

/** 审批动作颜色 */
const ACTION_COLOR: Record<string, string> = {
  APPROVE: 'green',
  REJECT: 'red',
  DELEGATE: 'blue',
};

/** 格式化时间戳 */
function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

/** 我已审批静态列定义 */
const COMPLETED_COLUMNS: ColDef<FlowTaskSummary>[] = [
  {
    headerName: '流程名称',
    field: 'flowName',
    width: 220,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      (params.value as string | undefined) ?? params.data?.flowCode ?? '-',
  },
  {
    headerName: '审批动作',
    field: 'action',
    width: 120,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => {
      const action = params.value as string | undefined;
      return action ? (
        <Tag color={ACTION_COLOR[action] ?? 'default'}>{ACTION_LABEL[action] ?? action}</Tag>
      ) : (
        '-'
      );
    },
  },
  {
    headerName: '审批时间',
    field: 'completedAt',
    width: 180,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      formatDateTime(params.value as string | undefined),
  },
  {
    headerName: '审批意见',
    field: 'comment',
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      (params.value as string | null | undefined) ?? '-',
  },
];

/** OA 我已审批 — 内容面板组件 */
export function OaCompletedPanel() {
  const completedQuery = useMyCompletedTasksQuery();

  return (
    <div className="page-panels-layout">
      <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
        <AgGridCrudPage
          rowData={completedQuery.data ?? []}
          columnDefs={COMPLETED_COLUMNS}
          showToolbar={false}
          enableRowSelection={false}
          getRowId={(params) => String(params.data.id)}
          domLayout="autoHeight"
          loading={completedQuery.isLoading}
          pagination={true}
          paginationPageSize={10}
        />
      </PaneCard>
    </div>
  );
}

export default OaCompletedPanel;
