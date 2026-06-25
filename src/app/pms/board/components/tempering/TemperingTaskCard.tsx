import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import React, { useState, useCallback } from 'react';


import styles from './TemperingTaskCard.module.css';

export type TemperingTaskStatus = 'in_progress' | 'not_started' | 'completed';
export type TemperingTaskPriority = 'required' | 'optional';

export interface TemperingTaskPiece {
  id: number;
  dimensions: string;
  count: number;
}

export interface TemperingTaskItem {
  id: number;
  processFlow: string;
  rackNo: string;
  highlightSteps: string[];
  status: TemperingTaskStatus;
  stats: {
    cut: number;
    broken: number;
    total: number;
  };
  product: string;
  orderNo: string;
  customer: string;
  pieces: TemperingTaskPiece[];
  priority: TemperingTaskPriority;
  material: string;
}

interface TemperingTaskCardProps {
  task: TemperingTaskItem;
  onReportDamage?: (task: TemperingTaskItem, piece: TemperingTaskPiece) => void;
  onHandover?: (task: TemperingTaskItem) => void;
}

const STATUS_CARD_CLASS: Record<TemperingTaskStatus, string> = {
  in_progress: styles.cardInProgress ?? '',
  not_started: styles.cardNotStarted ?? '',
  completed: styles.cardCompleted ?? '',
};

const STATUS_BADGE_CLASS: Record<TemperingTaskStatus, string> = {
  in_progress: styles.statusBadgeInProgress ?? '',
  not_started: styles.statusBadgeNotStarted ?? '',
  completed: styles.statusBadgeCompleted ?? '',
};

const STATUS_NUM_CLASS: Record<TemperingTaskStatus, string> = {
  in_progress: styles.statsNumInProgress ?? '',
  not_started: styles.statsNumNotStarted ?? '',
  completed: styles.statsNumCompleted ?? '',
};

const STATUS_TAG_TEXT: Record<TemperingTaskStatus, string> = {
  in_progress: '进行中',
  not_started: '未开始',
  completed: '已完成',
};

function renderProcessFlow(flow: string, highlightSteps: string[]): React.ReactNode {
  const parts = flow.split('-');
  if (parts.length < 2) return flow;

  const prefix = parts[0];
  const steps = parts.slice(1);

  return (
    <>
      {prefix}-
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          {i > 0 && '-'}
          {highlightSteps.includes(step) ? (
            <span className={styles.highlightStep}>{step}</span>
          ) : (
            step
          )}
        </React.Fragment>
      ))}
    </>
  );
}

export const TemperingTaskCard: React.FC<TemperingTaskCardProps> = ({
  task,
  onReportDamage,
  onHandover,
}) => {
  const [expanded, setExpanded] = useState(false);

  const handleToggleExpand = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const handleReportDamage = useCallback(
    (piece: TemperingTaskPiece) => {
      onReportDamage?.(task, piece);
    },
    [task, onReportDamage],
  );

  const handleHandover = useCallback(() => {
    onHandover?.(task);
  }, [task, onHandover]);

  const cardClass = STATUS_CARD_CLASS[task.status];
  const badgeClass = STATUS_BADGE_CLASS[task.status];
  const numClass = STATUS_NUM_CLASS[task.status];
  const isDisabled = task.status === 'completed' || task.status === 'not_started';

  return (
    <div className={`${styles.card} ${cardClass}`}>
      {/* Status badge */}
      <div className={`${styles.statusBadge} ${badgeClass}`}>
        {STATUS_TAG_TEXT[task.status]}
      </div>

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.title}>
          {renderProcessFlow(task.processFlow, task.highlightSteps)}（{task.rackNo}）
        </div>
      </div>

      {/* Production stats */}
      <div className={styles.stats}>
        <span className={styles.statsItem}>
          切 <span className={numClass}>{task.stats.cut}</span>
        </span>
        <span className={styles.statsItem}>
          破损{' '}
          <span className={task.stats.broken > 0 ? styles.statsNumBroken : numClass}>
            {task.stats.broken > 0 ? task.stats.broken : '-'}
          </span>
        </span>
        <span className={styles.statsItem}>
          总计 <span className={numClass}>{task.stats.total}</span>
        </span>
      </div>

      {/* Divider */}
      <div className={styles.divider} />

      {/* Expand trigger */}
      {!expanded && (
        <div className={styles.expandTrigger} onClick={handleToggleExpand}>
          展开明细 <DownOutlined className={styles.iconSmall} />
        </div>
      )}

      {/* Expanded detail section */}
      {expanded && (
        <>
          <div className={styles.detailSection}>
            {/* Product & Order info */}
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>
                <span className={styles.detailBar} />
                产品：{task.product}
              </span>
              <span className={styles.detailSub}>
                订单编号{task.orderNo} | 客户{task.customer}
              </span>
            </div>

            {/* Piece rows with report-damage buttons */}
            {task.pieces.map((piece) => (
              <div key={piece.id} className={styles.pieceRow}>
                <span className={styles.pieceNum}>{piece.id}</span>
                <span className={styles.pieceInfo}>
                  {piece.count}条 {piece.dimensions} {piece.count}片
                </span>
                <span className={styles.pieceAction}>
                  <Button
                    danger
                    ghost
                    size="small"
                    onClick={() => handleReportDamage(piece)}
                  >
                    报损
                  </Button>
                </span>
              </div>
            ))}

            {/* Handover button */}
            <Button
              type="primary"
              block
              disabled={isDisabled}
              onClick={handleHandover}
            >
              交割
            </Button>
          </div>

          {/* Collapse trigger */}
          <div className={styles.collapseTrigger} onClick={handleToggleExpand}>
            收起明细 <UpOutlined className={styles.iconSmall} />
          </div>
        </>
      )}

      {/* Bottom meta */}
      <div className={styles.bottomMeta}>
        <span
          className={`${styles.priorityTag} ${
            task.priority === 'required' ? styles.priorityTagRequired : styles.priorityTagOptional
          }`}
        >
          {task.priority === 'required' ? '必排' : '可选'}
        </span>
        <span className={styles.materialInfo}>{task.material}</span>
      </div>
    </div>
  );
};