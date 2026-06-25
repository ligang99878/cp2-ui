import { Progress } from 'antd';

import dayjs from 'dayjs';
import React, { useMemo } from 'react';
import { designTokens } from '@pane/web-core';

/**
 * SLA 环形倒计时仪表盘组件
 *
 * 使用 antd Progress type="circle" 实现环形进度，
 * 显示剩余时间 / 超期时间 / 已完成状态。
 */

export interface SlaGaugeProps {
  dueAt: string; // ISO 截止时间
  createdAt: string; // ISO 创建时间（用于计算总 SLA 时长）
  status: string; // 任务状态
  isOverdue: boolean;
}

/** 格式化剩余/超出时间为紧凑中文 */
function formatRemaining(ms: number): string {
  const absMinutes = Math.floor(Math.abs(ms) / 60000);
  if (absMinutes < 1) return '1分钟';
  if (absMinutes < 60) return `${absMinutes}分钟`;

  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  if (hours < 24) {
    return minutes > 0 ? `${hours}小时${minutes}分` : `${hours}小时`;
  }

  const days = Math.floor(hours / 24);
  const remainHours = hours % 24;
  return remainHours > 0 ? `${days}天${remainHours}小时` : `${days}天`;
}

/** 根据进度比例获取颜色 */
function getProgressColor(ratio: number): string {
  if (ratio > 1) return designTokens.supportError; // 逾期 → 红色
  if (ratio > 0.75) return designTokens.supportWarning; // 75-100% → 黄色
  if (ratio > 0.5) return '#f39c12'; // 50-75% → 橙色（designTokens 无橙色，使用标准橙色）
  return designTokens.supportSuccess; // < 50% → 绿色
}

export default function SlaGauge({ dueAt, createdAt, status, isOverdue }: SlaGaugeProps) {
  const isCompleted = status === 'COMPLETED';

  const { percent, centerText, centerColor } = useMemo(() => {
    if (isCompleted) {
      return {
        percent: 100,
        centerText: '已完成 ✓',
        centerColor: designTokens.supportSuccess,
      };
    }

    const now = dayjs();
    const created = dayjs(createdAt);
    const due = dayjs(dueAt);

    // 防御：无效日期时降级显示
    if (!created.isValid() || !due.isValid()) {
      return {
        percent: 0,
        centerText: '-',
        centerColor: designTokens.gray60,
      };
    }

    const totalSla = due.diff(created); // 总 SLA 时长（ms）
    const elapsed = now.diff(created); // 已用时间（ms）

    if (totalSla <= 0) {
      // 降级：截止时间早于创建时间，视为已逾期
      return {
        percent: 100,
        centerText: '超期',
        centerColor: designTokens.supportError,
      };
    }

    const ratio = elapsed / totalSla;
    const displayPercent = Math.min(Math.round(ratio * 100), 100);

    if (isOverdue || ratio > 1) {
      const overMs = now.diff(due);
      return {
        percent: displayPercent,
        centerText: `超期${formatRemaining(overMs)}`,
        centerColor: designTokens.supportError,
      };
    }

    const remainingMs = due.diff(now);
    return {
      percent: displayPercent,
      centerText: formatRemaining(remainingMs),
      centerColor: getProgressColor(ratio),
    };
  }, [dueAt, createdAt, status, isOverdue, isCompleted]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: 110,
        flexShrink: 0,
      }}
    >
      <Progress
        type="circle"
        percent={percent}
        size={100}
        strokeColor={centerColor}
        format={() => (
          <div
            style={{
              fontSize: designTokens.fontSizeCaption,
              fontWeight: 600,
              color: centerColor,
              textAlign: 'center',
              lineHeight: 1.3,
              wordBreak: 'break-all',
            }}
          >
            {centerText}
          </div>
        )}
      />
      <span
        style={{
          marginTop: designTokens.spacing02,
          fontSize: 11,
          color: designTokens.gray60,
        }}
      >
        SLA
      </span>
    </div>
  );
}
