import React from 'react';

import styles from './OrderLogTimeline.module.css';
import {
  CARD_STYLE, SECTION_TITLE,
  FIELD_LABELS, STATUS_LABELS, OPERATION_LABELS,
  translateRemark, translateValue, fmtDate,
} from './order-detail-constants';

// ============================================================================
// 子组件：操作记录（使用真实 logs 数据）
// ============================================================================

/** 日志条目类型 —— 后端返回的操作日志字段 */
export interface LogEntry {
  id?: string;
  operationType?: string;
  operatedAt?: string;
  operator?: string;
  operationGroupId?: string;
  changedField?: string;
  oldValue?: string;
  newValue?: string;
  statusAtOp?: string;
}

export const OrderDetailActions = ({ logs, maxLogHeight }: { logs: LogEntry[]; maxLogHeight?: number }) => {
  type LineGroup = { groupId: string; parts: string[] };
  type DotGroup = {
    key: string;
    label: string;
    operatedAt: string;
    operator: string;
    statusAtOp: string;
    lineGroups: LineGroup[];
  };

  const dots: DotGroup[] = [];

  for (const log of logs) {
    const opType = log.operationType ?? '';
    const label = OPERATION_LABELS[opType] || opType;
    const displayTime = fmtDate(log.operatedAt);
    const dotKey = `${displayTime}|${log.operator ?? ''}|${opType}`;
    const lineGroupId = log.operationGroupId || log.operatedAt || log.id || '';

    let part: string | null = null;
    const changedField = log.changedField;
    if (changedField === 'remark' && log.newValue) {
      part = `原因: ${translateRemark(log.newValue)}`;
    } else if (changedField && changedField !== 'remark') {
      const fieldLabel = FIELD_LABELS[changedField] || changedField;
      const oldVal = translateValue(changedField, log.oldValue);
      const newVal = translateValue(changedField, log.newValue);
      part = `${fieldLabel}: ${oldVal} → ${newVal}`;
    }

    let dot = dots[dots.length - 1];
    if (!dot || dot.key !== dotKey) {
      dot = { key: dotKey, label, operatedAt: log.operatedAt ?? '', operator: log.operator ?? '', statusAtOp: log.statusAtOp ?? '', lineGroups: [] };
      dots.push(dot);
    }

    let lineGroup = dot.lineGroups.find(lg => lg.groupId === lineGroupId);
    if (!lineGroup) {
      lineGroup = { groupId: lineGroupId, parts: [] };
      dot.lineGroups.push(lineGroup);
    }
    if (part) lineGroup.parts.push(part);
  }

  const renderLines = (lineGroups: LineGroup[]) => {
    const lines = lineGroups
      .map(lg => lg.parts.join(' | '))
      .filter(Boolean);
    if (lines.length === 0) return null;
    return (
      <div className={styles.colored}>
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
    );
  };

  return (
    <div style={CARD_STYLE}>
      <div style={SECTION_TITLE}>操作记录</div>
      {logs.length === 0 && <div className={styles.colored2}>暂无记录</div>}
      <div className={`${styles.pl8} order-detail-scroll-col`} style={{ ...(maxLogHeight ? { maxHeight: maxLogHeight, overflowY: 'auto' as const } : {}) }}>
        {dots.map((group, index) => (
          <div key={`${group.key}-${index}`} className={styles.flexRow}>
            <div className={styles.flexCol}>
              <div className={styles.rounded} />
              {index < dots.length - 1 && (
                <div className={styles.styled} />
              )}
            </div>
            <div className={styles.styled2}>
              <div className={styles.flexRow2}>
                <span>{fmtDate(group.operatedAt)}</span>
                <span>{group.operator}</span>
                {group.statusAtOp && <span className={styles.support_warning}>[{STATUS_LABELS[group.statusAtOp] || group.statusAtOp}]</span>}
                <span className={styles.weight500}>{group.label}</span>
              </div>
              {renderLines(group.lineGroups)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
