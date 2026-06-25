import { Steps } from 'antd';

import dayjs from 'dayjs';
import React from 'react';
import { designTokens } from '@pane/web-core';

/**
 * 阶段进度条组件——使用 antd Steps 横向展示任务生命周期阶段
 *
 * 创建 ──→ 认领 ──→ 开始处理 ──→ 完成
 */

export interface TaskProgressStepsProps {
  status: string; // PENDING | CLAIMED | IN_PROGRESS | COMPLETED | CANCELLED
  createdAt: string;
  claimedAt?: string;
  startedAt?: string;
  completedAt?: string;
  isOverdue?: boolean;
}

/** 将毫秒差值格式化为可读耗时字符串 */
function formatDuration(from: string, to: string): string {
  const diff = dayjs(to).diff(dayjs(from), 'minute');
  if (diff < 1) return '1分钟';
  if (diff < 60) return `${diff}分钟`;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  if (hours < 24) {
    return minutes > 0 ? `${hours}小时${minutes}分` : `${hours}小时`;
  }
  const days = Math.floor(hours / 24);
  const remainHours = hours % 24;
  return remainHours > 0 ? `${days}天${remainHours}小时` : `${days}天`;
}

/** 根据 status 映射到步骤索引 */
function getStepIndex(status: string): number {
  switch (status) {
    case 'PENDING':
      return 0;
    case 'CLAIMED':
      return 1;
    case 'IN_PROGRESS':
      return 2;
    case 'COMPLETED':
      return 3;
    case 'CANCELLED':
      return 1; // 取消时停留在当前步骤显示错误
    default:
      return 0;
  }
}

export default function TaskProgressSteps({
  status,
  createdAt,
  claimedAt,
  startedAt,
  completedAt,
  isOverdue,
}: TaskProgressStepsProps) {
  const current = getStepIndex(status);
  const isCancelled = status === 'CANCELLED';

  // 步骤到达时间描述
  const descriptions: (string | undefined)[] = [
    createdAt ? dayjs(createdAt).format('MM-DD HH:mm') : undefined,
    claimedAt ? dayjs(claimedAt).format('MM-DD HH:mm') : undefined,
    startedAt ? dayjs(startedAt).format('MM-DD HH:mm') : undefined,
    completedAt ? dayjs(completedAt).format('MM-DD HH:mm') : undefined,
  ];

  // 阶段耗时——在步骤 title 后追加
  const durations: (string | undefined)[] = [
    undefined, // 第一步无前置耗时
    claimedAt && createdAt ? formatDuration(createdAt, claimedAt) : undefined,
    startedAt && claimedAt ? formatDuration(claimedAt, startedAt) : undefined,
    completedAt && startedAt ? formatDuration(startedAt, completedAt) : undefined,
  ];

  const stepsItems = ['创建', '认领', '开始处理', '完成'].map((label, idx) => {
    const duration = durations[idx];
    const desc = descriptions[idx];
    return {
      title: (
        <span>
          {label}
          {duration && (
            <span
              style={{
                fontSize: 11,
                color: designTokens.gray60,
                marginLeft: designTokens.spacing02,
              }}
            >
              ({duration})
            </span>
          )}
        </span>
      ),
      description: desc ?? undefined,
    };
  });

  // 逾期或取消 → Steps status 设为 error
  const stepsStatus: 'error' | undefined = isOverdue || isCancelled ? 'error' : undefined;

  return (
    <Steps
      direction="horizontal"
      size="small"
      current={isCancelled ? current : current}
      status={stepsStatus}
      items={stepsItems}
      style={{ marginBottom: designTokens.spacing03 }}
    />
  );
}
