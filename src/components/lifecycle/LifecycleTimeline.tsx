import { Timeline, Typography, Empty, Spin } from 'antd';

import styles from './LifecycleTimeline.module.css';

import { useLifecycleHistoryQuery } from '@/hooks/useLifecycle';

const { Text } = Typography;

interface LifecycleTimelineProps {
  /** 实体类型标识（entity type） */
  entityType: string;
  /** 实体 ID */
  entityId: string;
}

/**
 * LifecycleTimeline — 状态变更时间线
 *
 * 展示实体的完整审计轨迹（audit trail），包括操作人、触发器（trigger）、
 * 状态迁移（from → to）、门控类型（gate）、备注（comment）与时间戳。
 */
export function LifecycleTimeline({ entityType, entityId }: LifecycleTimelineProps) {
  const { data: events, isLoading } = useLifecycleHistoryQuery(entityType, entityId);

  if (isLoading) return <Spin size="small" />;
  if (!events?.length) return <Empty description="暂无状态变更记录" />;

  const items = events.map((event) => ({
    key: event.id,
    children: (
      <div>
        <div>
          <Text strong>{event.operatorName ?? event.operatorId ?? '系统'}</Text>
          {' '}
          执行了
          {' '}
          <Text code>{event.trigger}</Text>
        </div>
        <div>
          <Text type="secondary">
            {event.fromStatus} → {event.toStatus}
          </Text>
          {event.gate !== 'AUTO' && <Text type="secondary"> ({event.gate})</Text>}
        </div>
        {event.comment && (
          <div>
            <Text type="secondary">备注: {event.comment}</Text>
          </div>
        )}
        <div>
          <Text type="secondary" className={styles.timestamp}>
            {new Date(event.createdAt).toLocaleString('zh-CN')}
          </Text>
        </div>
      </div>
    ),
  }));

  return <Timeline items={items} />;
}
