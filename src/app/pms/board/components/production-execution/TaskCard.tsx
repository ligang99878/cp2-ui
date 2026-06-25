;
import React from 'react';

import styles from './TaskCard.module.css';
import { designTokens, PaneCard } from '@pane/web-core';


export type TaskStatus = 'in_progress' | 'not_started' | 'completed';

interface TaskCardProps {
  title: string;
  specs: string;
  batch: string;
  progress: {
    group: { current: number; total: number };
    piece: { current: number; total: number };
  };
  area: number;
  broken: number;
  status: TaskStatus;
  isRequired?: boolean;
  onClick?: () => void;
}

const STATUS_STYLES: Record<
  TaskStatus,
  {
    background: string;
    border: string;
    tagText: string;
    statusBg: string;
    numColor: string;
  }
> = {
  in_progress: {
    background: 'linear-gradient(180deg, designTokens.blue20 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.blue20',
    tagText: '进行中',
    statusBg: 'linear-gradient(89deg, designTokens.blue50 -25.67%, designTokens.blue60 99.62%)',
    numColor: designTokens.blue60,
  },
  not_started: {
    background: 'linear-gradient(180deg, designTokens.supportSuccessBg 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.borderDefault',
    tagText: '未开始',
    statusBg: 'linear-gradient(89deg, designTokens.supportSuccess -25.67%, designTokens.supportSuccess 99.62%)',
    numColor: designTokens.textPlaceholder,
  },
  completed: {
    background: 'linear-gradient(180deg, designTokens.borderDefault 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.borderDefault',
    tagText: '已完成',
    statusBg: 'linear-gradient(89deg, designTokens.borderDefault -25.67%, designTokens.textSecondary 99.62%)',
    numColor: designTokens.textPlaceholder,
  },
};

export const TaskCard: React.FC<TaskCardProps> = ({
  title,
  specs,
  batch,
  progress,
  area,
  broken,
  status,
  isRequired,
  onClick,
}) => {
  const s = STATUS_STYLES[status];

  return (
    <PaneCard
      hoverable
      onClick={onClick}
      style={{
        background: s.background,
        border: s.border,
        borderRadius: designTokens.radiusMdLg,
        overflow: 'hidden',
        position: 'relative',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
      styles={{ body: { padding: designTokens.spacing04, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0  }}}
    >
      {/* Header */}
      <div className={styles.flexAlign}>
        {isRequired && (
          <span className={styles.weight500}>
            必排
          </span>
        )}
        <span className={styles.weight600}>
          {title}
        </span>
      </div>

      <div className={styles.mb8}>
        {specs}
      </div>

      {/* Stats grid */}
      <div className={styles.gridContainer}>
        <div className={styles.flexCol}>
          <span style={{ fontSize: designTokens.gridFontSize, fontWeight: designTokens.fontWeightMedium, color: s.numColor }}>
            {progress.group.current}/{progress.group.total}
          </span>
          <span className={styles.colored}>组</span>
        </div>
        <div className={styles.flexCol}>
          <span style={{ fontSize: designTokens.gridFontSize, fontWeight: designTokens.fontWeightMedium, color: s.numColor }}>
            {progress.piece.current}/{progress.piece.total}
          </span>
          <span className={styles.colored}>片</span>
        </div>
        <div className={styles.flexCol}>
          <span style={{ fontSize: designTokens.gridFontSize, fontWeight: designTokens.fontWeightMedium, color: s.numColor }}>{area}</span>
          <span className={styles.colored2}>面积(㎡)</span>
        </div>
        <div className={styles.flexCol}>
          {broken > 0 ? (
            <span className={styles.weight5002}>{broken}</span>
          ) : (
            <span className={styles.weight5003}>-</span>
          )}
          <span className={styles.colored}>破损</span>
        </div>
      </div>

      <div className={styles.colored3}>
        {batch}
      </div>

      {/* Status badge */}
      <div style={{
        position: 'absolute',
        top: 0,
        right: 0,
        padding: '2px 10px',
        fontSize: 11,
        color: 'var(--background)',
        borderBottomLeftRadius: 8,
        background: s.statusBg,
      }}>
        {s.tagText}
      </div>
    </PaneCard>
  );
};
