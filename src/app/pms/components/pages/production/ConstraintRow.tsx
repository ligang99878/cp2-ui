import { EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import React from 'react';

import styles from './ConstraintRow.module.css';
import type { Constraint, CascaderOption } from './OptimizationParamsPage';
import { breakpointsToLabels } from './utils/range-bucket';

/** 从 API 子选项的 label 中提取单位后缀（如 "12mm" → "mm"） */
function extractUnit(children: CascaderOption[]): string {
  for (const child of children) {
    const unit = child.label.replace(/[\d.-]+/g, '').trim();
    if (unit) return unit;
  }
  return '';
}

interface ConstraintRowProps {
  constraint: Constraint;
  onEdit: () => void;
  onDelete: () => void;
  cascaderOptions: CascaderOption[];
}

/** 获取约束条件的展示摘要文本 */
function getConstraintSummary(
  constraint: Constraint,
  options: CascaderOption[],
): string {
  const opt = options.find(
    (o) =>
      o.value === constraint.paramName ||
      o.label === constraint.paramName,
  );
  const children = opt?.children || [];

  if (constraint.mode === 'range') {
    return breakpointsToLabels(constraint.breakpoints).join(', ');
  }

  // 值模式：查找 label 展示，找不到时拼上单位
  const unit = extractUnit(children);
  return constraint.values
    .map((v) => {
      const child = children.find((c) => c.value === v);
      if (child) return child.label;
      return unit ? `${v}${unit}` : v;
    })
    .join(', ');
}

export default function ConstraintRow({
  constraint,
  onEdit,
  onDelete,
  cascaderOptions,
}: ConstraintRowProps) {
  const summary = getConstraintSummary(constraint, cascaderOptions);

  return (
    <div
      className={styles.flexCenter}
    >
      <div
        className={styles.flexAlign}
      >
        <span
          className={styles.weight500}
        >
          {constraint.paramName}
        </span>
        <span className={styles.text_disabled}>|</span>
        <span
          className={styles.colored}
        >
          {summary || '(无值)'}
        </span>
        {constraint.mode === 'range' && (
          <span
            className={styles.padded}
          >
            范围
          </span>
        )}
      </div>
      <div
        className={styles.flexRow}
      >
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          onClick={onEdit}
        />
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={onDelete}
        />
      </div>
    </div>
  );
}
