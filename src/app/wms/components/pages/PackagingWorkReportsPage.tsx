import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useAuthStore } from '@pane/web-core';
import { PACKAGING_WORK_REPORT_META } from '@pane-wms/shared';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import WorkReportLinesEditor from '../WorkReportLinesEditor';
import WorkerSelect from '../WorkerSelect';

import styles from './PackagingWorkReportsPage.module.css';

import { PACKAGING_WORK_REPORT_AUDIT_STATUS_MAP as auditStatusMap } from '@/app/wms/constants/wms-status';


export default function PackagingWorkReportsPage() {
  const { user } = useAuthStore();
  const [createTriggerCount, setCreateTriggerCount] = useState(0);

  // Default values for create form
  const defaultCreateValues = {
    operatorId: user?.id,
    operatorName: user?.realName || user?.username,
    auditStatus: 'approved', // 默认自动审批
  };

  const actions: AgCrudAction[] = [
    {
      key: 'create',
      type: 'create',
      label: '提交报工',
      onClick: async () => {
        // Open create drawer
        setCreateTriggerCount((c) => c + 1);
      },
    },
  ];

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
      meta={PACKAGING_WORK_REPORT_META}
      columnOverrides={{
        reporterName: {
          cellRenderer: ({ value, data }: ICellRendererParams) => {
            const reporter = value as string;
            const submittedBy = data?.submittedByName as string;
            if (reporter && submittedBy && reporter !== submittedBy) {
              return (
                <span>
                  {reporter}
                  <Tag color="blue" className={styles.ml4}>
                    代
                  </Tag>
                </span>
              );
            }
            return reporter || '-';
          },
        },
        auditStatus: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = value as string;
            const m = auditStatusMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
      actions={actions}
      createTrigger={createTriggerCount}
      defaultCreateValues={defaultCreateValues}
      createFormItems={
        <>
          <WorkerSelect name="reporterId" label="报工人" required={false} />
          <WorkReportLinesEditor />
        </>
      }
    />
    </PaneCard>
  );
}
