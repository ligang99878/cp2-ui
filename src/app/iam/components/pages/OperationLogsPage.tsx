;
import { AgGridCrudPage, Tag, CapsuleTabs, PaneCard } from '@pane/web-core';
import { OPERATION_LOG_META } from '../../shared/metadata';
import type { ICellRendererParams } from '@pane/web-core';
import React from 'react';

import styles from './OperationLogsPage.module.css';

const ACTION_MAP: Record<string, { label: string; color: string }> = {
  login: { label: '登录', color: 'green' },
  create: { label: '创建', color: 'blue' },
  update: { label: '更新', color: 'orange' },
  delete: { label: '删除', color: 'red' },
  approve: { label: '审批', color: 'purple' },
};

const columnOverrides = {
  action: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      const mapped = ACTION_MAP[v];
      return mapped ? <Tag color={mapped.color}>{mapped.label}</Tag> : <Tag>{v}</Tag>;
    },
  },
  module: {
    cellRenderer: (params: ICellRendererParams) => <Tag>{params.value as string}</Tag>,
  },
  targetType: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      return v ? <Tag color="cyan">{v}</Tag> : '-';
    },
  },
  targetId: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      return v ? <span className={styles.styled}>{v.slice(0, 8)}...</span> : '-';
    },
  },
  userId: {
    cellRenderer: (params: ICellRendererParams) => {
      const record = params.data as Record<string, unknown>;
      const user = record.user as
        | { username?: string; realName?: string | null }
        | null
        | undefined;
      return user?.realName || user?.username || '-';
    },
  },
  createdAt: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      return v ? new Date(v).toLocaleString() : '-';
    },
  },
};

export function OperationLogsPageContent() {
  return (
    <div className="page-panels-layout">
      <PaneCard className={styles.flexCol}>
        <AgGridCrudPage meta={OPERATION_LOG_META} columnOverrides={columnOverrides} />
      </PaneCard>
    </div>
  );
}

export default function OperationLogsPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '操作日志',
          children: <OperationLogsPageContent />,
        },
      ]}
    />
  );
}
