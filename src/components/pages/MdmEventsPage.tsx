import { AgGridCrudPage, Tag } from '@pane/web-core';
import { MDM_CHANGE_EVENT_META } from '@pane-mdg/shared';
import { Descriptions, Modal, Typography } from 'antd';
import React, { useState, useCallback } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { useEntityTypeLabelsQuery } from '../../hooks/useEntityTypeLabels';

import styles from './MdmEventsPage.module.css';

const { Text } = Typography;

/** 历史事件动作标签（仅用于已有记录展示） */
const ACTION_LABELS: Record<string, string> = {
  PUBLISH: '发布',
  ARCHIVE: '归档',
  REVERT_TO_DRAFT: '撤回为草稿',
};

const ACTION_COLORS: Record<string, string> = {
  PUBLISH: 'green',
  ARCHIVE: 'orange',
  REVERT_TO_DRAFT: 'blue',
};

type EventRecord = {
  id: string;
  entityType: string;
  entityId: string;
  entityCode?: string | null;
  entityName?: string | null;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  revision?: number;
  operatorName?: string;
  remark?: string;
  contentHash?: string;
  entitySnapshot?: unknown;
  createdAt: string;
};

const MdmEventsPage: React.FC = () => {
  const { labelMap: entityTypeLabels } = useEntityTypeLabelsQuery();
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<EventRecord | null>(null);

  const handleRowClick = useCallback((record: Record<string, unknown>) => {
    setDetailRecord(record as EventRecord);
    setDetailOpen(true);
  }, []);

  return (
    <div className="page-panels-layout">
      <div className={styles.flexCol}>
        <AgGridCrudPage
          meta={MDM_CHANGE_EVENT_META}
          columnOverrides={{
            entityType: {
              cellRenderer: (params: ICellRendererParams) => {
                const v = params.value as string;
                return <Tag>{entityTypeLabels[v] ?? v}</Tag>;
              },
            },
            action: {
              cellRenderer: (params: ICellRendererParams) => {
                const v = params.value as string;
                return (
                  <Tag color={ACTION_COLORS[v] ?? 'default'} className={styles.roundedvar___border_radius}>
                    {ACTION_LABELS[v] ?? v}
                  </Tag>
                );
              },
            },
            fromStatus: {
              cellRenderer: (params: ICellRendererParams) => {
                const v = params.value as string;
                return <Text type="secondary">{v || '-'}</Text>;
              },
            },
            toStatus: {
              cellRenderer: (params: ICellRendererParams) => {
                const v = params.value as string;
                return <Text>{v || '-'}</Text>;
              },
            },
          }}
          onRowClick={handleRowClick}
        />
      </div>

      <Modal
        title="事件详情"
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={384}
      >
        {detailRecord && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="实体类型">
              <Tag>{entityTypeLabels[detailRecord.entityType] ?? detailRecord.entityType}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="实体编码">
              <Text copyable className={styles.textvar___font_size_caption}>
                {detailRecord.entityCode || detailRecord.entityId}
              </Text>
              {detailRecord.entityName && (
                <Text type="secondary" className={styles.styled}>
                  {detailRecord.entityName}
                </Text>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="动作">
              <Tag color={ACTION_COLORS[detailRecord.action] ?? 'default'} className={styles.roundedvar___border_radius}>
                {ACTION_LABELS[detailRecord.action] ?? detailRecord.action}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="修订号">
              {detailRecord.revision ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label="原状态">
              <Text type="secondary">{detailRecord.fromStatus || '-'}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="新状态">
              {detailRecord.toStatus || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="操作人">
              {detailRecord.operatorName || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="事件时间">
              {detailRecord.createdAt ? new Date(detailRecord.createdAt).toLocaleString('zh-CN') : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="备注" span={2}>
              {detailRecord.remark || '-'}
            </Descriptions.Item>
            {detailRecord.contentHash && (
              <Descriptions.Item label="内容哈希" span={2}>
                <Text copyable className={styles.styled2}>
                  {detailRecord.contentHash}
                </Text>
              </Descriptions.Item>
            )}
            {detailRecord.entitySnapshot != null ? (
              <Descriptions.Item label="快照数据" span={2}>
                <pre className={styles.padded}>
                  {JSON.stringify(detailRecord.entitySnapshot, null, 2)}
                </pre>
              </Descriptions.Item>
            ) : null}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default MdmEventsPage;
