import { ReloadOutlined } from '@ant-design/icons';

import { Spin, Tag } from '@pane/web-core';
import { Empty, Button } from 'antd';
import React, { useCallback } from 'react';

import styles from './ProcessKanbanView.module.css';
import {
  useProductionRecordGroupByProcessQuery,
  type ProductionRecord,
  type ProcessGroup,
} from './api/use-production-records';
import { designTokens } from '@pane/web-core';


// ===================== 状态映射 =====================

const PROCESS_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: '待加工', color: 'default' },
  in_progress: { label: '加工中', color: 'processing' },
  completed: { label: '已完工', color: 'green' },
};

// ===================== 看板卡片 =====================

function KanbanCard({
  record,
  onViewDetail,
}: {
  record: ProductionRecord;
  onViewDetail: (record: ProductionRecord) => void;
}) {
  const layerColor = {
    0: designTokens.supportInfoBg,
    1: designTokens.blue60,
    2: designTokens.supportSuccess,
    3: designTokens.supportWarning,
  }[record.layerIndex] || designTokens.textSecondary;

  const layerLabel = {
    0: '成品',
    1: '外片',
    2: '内片',
    3: '隔条',
  }[record.layerIndex] || `L${record.layerIndex}`;

  return (
    <div
      className={styles.mb6}
      onClick={() => onViewDetail(record)}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}
    >
      {/* 头部：片号 + 层级标签 */}
      <div className={styles.flexCenter}>
        <span className={styles.weight500}>{record.pieceNo}</span>
        <Tag color={layerColor} className={styles.padded}>
          {layerLabel}
        </Tag>
      </div>

      {/* SKU 名称 */}
      {record.productionBom?.skuName && (
        <div className={styles.mb4}>
          {record.productionBom.skuName}
        </div>
      )}

      {/* 状态 */}
      <div className={styles.flexCenter2}>
        <Tag
          color={PROCESS_STATUS[record.processStatus]?.color || 'default'}
          className={styles.padded2}
        >
          {PROCESS_STATUS[record.processStatus]?.label || record.processStatus}
        </Tag>
      </div>
    </div>
  );
}

// ===================== 看板列 =====================

function KanbanColumn({
  group,
  onViewDetail,
}: {
  group: ProcessGroup;
  onViewDetail: (record: ProductionRecord) => void;
}) {
  const total = group.counts.pending + group.counts.in_progress + group.counts.completed;
  const hasWarning = group.counts.pending > 20;

  return (
    <div style={{
      minWidth: 220,
      maxWidth: 260,
      flex: '0 0 auto',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--layer-01)',
      borderRadius: designTokens.radiusMdLg,
      overflow: 'hidden',
      border: hasWarning ? '1px solid designTokens.supportError' : '1px solid designTokens.borderDefault',
    }}>
      {/* 列头 */}
      <div style={{
        padding: '10px 12px',
        borderBottom: '1px solid designTokens.borderDefault',
        background: hasWarning ? designTokens.supportErrorBg : designTokens.background,
      }}>
        <div className={styles.flexCenter2}>
          <span className={styles.weight600}>{group.processName}</span>
          <Tag className={styles.styled}>{total}</Tag>
        </div>
        <div className={styles.flexRow}>
          {group.counts.pending > 0 && <span>待加工: {group.counts.pending}</span>}
          {group.counts.in_progress > 0 && <span className={styles.interactive}>加工中: {group.counts.in_progress}</span>}
          {group.counts.completed > 0 && <span className={styles.support_success}>完工: {group.counts.completed}</span>}
        </div>
        {hasWarning && (
          <div className={styles.colored}>
            积压预警
          </div>
        )}
      </div>

      {/* 卡片区 */}
      <div className={styles.padded3}>
        {group.records.map((record) => (
          <KanbanCard
            key={record.id}
            record={record}
            onViewDetail={onViewDetail}
          />
        ))}
        {group.records.length === 0 && (
          <div className={styles.padded4}>
            暂无记录
          </div>
        )}
      </div>
    </div>
  );
}

// ===================== 主组件 =====================

interface ProcessKanbanViewProps {
  productionOrderId?: string;
  productionDetailId?: string;
  onViewDetail?: (record: ProductionRecord) => void;
}

export default function ProcessKanbanView({
  productionOrderId,
  productionDetailId,
  onViewDetail,
}: ProcessKanbanViewProps) {
  const { data: groups, isLoading, refetch } = useProductionRecordGroupByProcessQuery({
    productionOrderId,
    productionDetailId,
  });

  const handleViewDetail = useCallback((record: ProductionRecord) => {
    onViewDetail?.(record);
  }, [onViewDetail]);

  if (isLoading) {
    return (
      <div className={styles.flexCenter3}>
        <Spin description="加载工序看板..." />
      </div>
    );
  }

  if (!groups || groups.length === 0) {
    return <Empty description="暂无工序数据" />;
  }

  // 统计总数
  const totalRecords = groups.reduce((sum, g) => sum + g.records.length, 0);

  return (
    <div className={styles.flexCol}>
      {/* 工具栏 */}
      <div className={styles.flexCenter4}>
        <div className={styles.flexAlign}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()} />
          <span className={styles.colored2}>
            {groups.length} 个工序 | {totalRecords} 条记录
          </span>
        </div>
      </div>

      {/* 看板区域 - 横向滚动 */}
      <div className={styles.flexRow2}>
        {groups.map((group) => (
          <KanbanColumn
            key={group.processName}
            group={group}
            onViewDetail={handleViewDetail}
          />
        ))}
      </div>
    </div>
  );
}
