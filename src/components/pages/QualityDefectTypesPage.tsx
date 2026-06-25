import { AgGridCrudPage, Tag } from '@pane/web-core';
import { QUALITY_DEFECT_TYPE_META } from '@pane-mdg/shared';
import React, { useMemo } from 'react';

import { useEntityActions } from '../shared/useEntityActions';

import styles from './QualityDefectTypesPage.module.css';

const SEVERITY_MAP: Record<string, { label: string; color: string }> = {
  minor: { label: '轻微', color: 'blue' },
  major: { label: '严重', color: 'orange' },
  critical: { label: '致命', color: 'red' },
};

const PUBLISH_STATUS_MAP: Record<string, { label: string; color: string }> = {
  PUBLISHED: { label: '已发布', color: 'green' },
  DRAFT: { label: '草稿', color: 'orange' },
  ARCHIVED: { label: '已归档', color: 'default' },
};

const QualityDefectTypesPage: React.FC = () => {
  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/quality-defect-types',
    entityLabel: '质量缺陷类型',
  });

  const searchParams = useMemo(() => ({ _r: refreshTrigger }), [refreshTrigger]);

  return (
    <div className="page-panels-layout">
      <div className={styles.flexCol}>
        <AgGridCrudPage
          meta={QUALITY_DEFECT_TYPE_META}
          columnOverrides={{
            severity: {
              cellRenderer: ({ value }: { value: string }) => {
                const cfg = SEVERITY_MAP[value];
                return cfg ? <Tag color={cfg.color}>{cfg.label}</Tag> : <span>{value || '-'}</span>;
              },
            },
            isActive: {
              cellRenderer: ({ value }: { value: boolean }) =>
                value ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
            },
            publishStatus: {
              cellRenderer: ({ value }: { value: string }) => {
                const cfg = PUBLISH_STATUS_MAP[value];
                return cfg ? <Tag color={cfg.color}>{cfg.label}</Tag> : <span>{value || '-'}</span>;
              },
            },
          }}
          actions={allActions}
          extraSearchParams={searchParams}
        />
      </div>
      {modalElements}
    </div>
  );
};

export default QualityDefectTypesPage;
