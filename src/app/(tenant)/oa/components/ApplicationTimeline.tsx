import { Empty, Spin, Timeline, Typography } from 'antd';
import React from 'react';

import {
  useFlowInstanceHistoriesQuery,
  type FlowHistoryAction,
  type FlowHistoryItem,
} from '../hooks/useOaQueries';

import styles from './ApplicationTimeline.module.css';

const { Text } = Typography;

// ── 常量映射 ─────────────────────────────────────────────────────

/** 审批动作中文文案 */
const ACTION_LABEL: Record<string, string> = {
  START: '发起',
  APPROVE: '通过',
  REJECT: '驳回',
  DELEGATE: '转办',
};

/** 审批动作对应 Timeline dot（圆点）颜色 */
const ACTION_DOT_COLOR: Record<string, string> = {
  START: 'blue',
  APPROVE: 'green',
  REJECT: 'red',
  DELEGATE: 'orange',
};

/** 格式化时间戳 */
function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

/** 构建单条历史的 Timeline item 内容 */
function buildTimelineItem(item: FlowHistoryItem) {
  const action = item.action;
  const actionLabel = ACTION_LABEL[action] ?? action;
  const dotColor = ACTION_DOT_COLOR[action] ?? 'gray';
  const operatorName = item.operatorName ?? item.operatorId ?? '系统';

  return {
    color: dotColor,
    children: (
      <div className={styles.timelineItemContent}>
        <div>
          <Text strong>{operatorName}</Text>
          <Text type="secondary" className={styles.actionLabel}>
            {actionLabel}
          </Text>
        </div>
        <div>
          <Text type="secondary" className={styles.timeText}>
            {formatDateTime(item.createdAt)}
          </Text>
        </div>
        {item.comment && (
          <div className={styles.commentWrapper}>
            <Text className={styles.commentBlock}>
              {item.comment}
            </Text>
          </div>
        )}
      </div>
    ),
  };
}

// ── 主组件 ────────────────────────────────────────────────────────

interface Props {
  /** 关联的 workflow（审批工作流）实例 ID */
  flowInstanceId?: string | null;
}

/** 审批进度时间线组件 */
export function ApplicationTimeline({ flowInstanceId }: Props) {
  const { data: histories, isLoading } = useFlowInstanceHistoriesQuery(flowInstanceId);

  // 尚未提交审批
  if (!flowInstanceId) {
    return <Empty description="尚未提交审批" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  // 加载中
  if (isLoading) {
    return (
      <div className={styles.loadingWrapper}>
        <Spin description="加载审批记录..." />
      </div>
    );
  }

  // 历史记录为空
  if (!histories || histories.length === 0) {
    return <Empty description="暂无审批记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  const timelineItems = histories.map((item) => buildTimelineItem(item));

  return <Timeline items={timelineItems} />;
}
