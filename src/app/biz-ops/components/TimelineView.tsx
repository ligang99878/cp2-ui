import { Empty, Spin, Radio, Tooltip } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo } from 'react';

import styles from './TimelineView.module.css';
import { designTokens } from '@pane/web-core';

// ─── 类型定义 ──────────────────────────────────────────────────────────

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string;
  isOverdue: boolean;
  claimedAt?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface TimelineViewProps {
  tasks: Task[];
  loading: boolean;
  onTaskClick: (task: Task) => void;
}

// ─── 常量 ──────────────────────────────────────────────────────────────

const PROGRESS_MAP: Record<string, number> = {
  PENDING: 0,
  CLAIMED: 25,
  IN_PROGRESS: 60,
  COMPLETED: 100,
  CANCELLED: 0,
};

const PRIORITY_COLOR_MAP: Record<string, string> = {
  URGENT: '#ff4d4f',
  HIGH: '#faad14',
  NORMAL: '#1890ff',
  LOW: '#8c8c8c',
};

const PRIORITY_LABEL_MAP: Record<string, string> = {
  URGENT: '紧急',
  HIGH: '高',
  NORMAL: '普通',
  LOW: '低',
};

const STATUS_LABEL_MAP: Record<string, string> = {
  PENDING: '待认领',
  CLAIMED: '已认领',
  IN_PROGRESS: '进行中',
  COMPLETED: '已完成',
  OVERDUE: '已逾期',
  CANCELLED: '已取消',
};

type Granularity = 'hour' | 'day' | 'week';

// ─── 辅助函数 ──────────────────────────────────────────────────────────

/** 根据任务状态推算进度百分比 */
function getProgressPercent(status: string): number {
  return PROGRESS_MAP[status] ?? 0;
}

/** 获取任务条形的背景色 */
function getBarColor(task: Task): string {
  if (task.status === 'CANCELLED') return '#bfbfbf';
  if (task.status === 'COMPLETED') return '#52c41a';
  if (task.isOverdue) return '#ff4d4f';
  const due = dayjs(task.dueAt);
  const now = dayjs();
  if (due.isAfter(now)) {
    const diffHours = due.diff(now, 'hour');
    if (diffHours < 4) return '#faad14';
  }
  return '#52c41a';
}

/** 计算时间轴范围 */
function computeTimeRange(tasks: Task[], granularity: Granularity): { start: dayjs.Dayjs; end: dayjs.Dayjs } {
  let minDate: dayjs.Dayjs | null = null;
  let maxDate: dayjs.Dayjs | null = null;

  for (const task of tasks) {
    const created = dayjs(task.createdAt);
    const due = dayjs(task.dueAt);
    if (!minDate || created.isBefore(minDate)) minDate = created;
    if (!maxDate || due.isAfter(maxDate)) maxDate = due;
  }

  if (!minDate || !maxDate) {
    const today = dayjs().startOf('day');
    return { start: today, end: today.add(4, 'day').endOf('day') };
  }

  if (granularity === 'hour') {
    const today = dayjs().startOf('day');
    return { start: today, end: today.endOf('day') };
  }

  let start = minDate.startOf('day');
  let end = maxDate.endOf('day');
  const daysDiff = end.diff(start, 'day');

  if (daysDiff < 4) {
    const extend = Math.ceil((4 - daysDiff) / 2);
    start = start.subtract(extend, 'day');
    end = end.add(extend, 'day');
  }

  if (daysDiff > 30) {
    const now = dayjs();
    end = now.endOf('day');
    start = now.subtract(13, 'day').startOf('day');
  }

  return { start, end };
}

/** 生成时间格子 */
function generateTimeCells(start: dayjs.Dayjs, end: dayjs.Dayjs, granularity: Granularity): dayjs.Dayjs[] {
  const cells: dayjs.Dayjs[] = [];
  let current = start.clone();

  if (granularity === 'hour') {
    while (!current.isAfter(end)) {
      cells.push(current.clone());
      current = current.add(1, 'hour');
    }
  } else if (granularity === 'day') {
    while (!current.isAfter(end, 'day')) {
      cells.push(current.clone());
      current = current.add(1, 'day');
    }
  } else {
    while (!current.isAfter(end, 'week')) {
      cells.push(current.clone());
      current = current.add(1, 'week');
    }
  }

  return cells;
}

/** 格式化格子标签 */
function formatCellLabel(date: dayjs.Dayjs, granularity: Granularity): string {
  if (granularity === 'hour') return date.format('HH:mm');
  if (granularity === 'day') return date.format('MM/DD');
  return date.format('MM/DD');
}

/** 判断是否为周末 */
function isWeekend(date: dayjs.Dayjs): boolean {
  const dow = date.day();
  return dow === 0 || dow === 6;
}

/** 计算今日线位置（百分比） */
function getTodayLinePercent(start: dayjs.Dayjs, end: dayjs.Dayjs): number | null {
  const now = dayjs();
  if (now.isBefore(start) || now.isAfter(end)) return null;
  const total = end.diff(start);
  const elapsed = now.diff(start);
  return (elapsed / total) * 100;
}

/** 计算任务条形位置 */
function getTaskBarStyle(
  task: Task,
  start: dayjs.Dayjs,
  end: dayjs.Dayjs,
): { left: number; width: number } | null {
  const taskStart = dayjs(task.createdAt);
  const taskEnd = dayjs(task.dueAt);

  const totalMs = end.diff(start);
  if (totalMs <= 0) return null;

  if (taskEnd.isBefore(start) || taskStart.isAfter(end)) return null;

  const barStart = taskStart.isBefore(start) ? start : taskStart;
  const barEnd = taskEnd.isAfter(end) ? end : taskEnd;

  const left = (barStart.diff(start) / totalMs) * 100;
  const width = ((barEnd.diff(start) - barStart.diff(start)) / totalMs) * 100;

  return { left, width };
}

/** 计算里程碑位置 */
function getMilestonePercent(timeStr: string | undefined, start: dayjs.Dayjs, end: dayjs.Dayjs): number | null {
  if (!timeStr) return null;
  const time = dayjs(timeStr);
  if (time.isBefore(start) || time.isAfter(end)) return null;
  const total = end.diff(start);
  const elapsed = time.diff(start);
  return (elapsed / total) * 100;
}

// ─── 组件 ──────────────────────────────────────────────────────────────

export default function TimelineView({ tasks, loading, onTaskClick }: TimelineViewProps) {
  const [granularity, setGranularity] = useState<Granularity>('day');

  const { start, end } = useMemo(() => computeTimeRange(tasks, granularity), [tasks, granularity]);
  const cells = useMemo(() => generateTimeCells(start, end, granularity), [start, end, granularity]);
  const todayPercent = useMemo(() => getTodayLinePercent(start, end), [start, end]);

  if (loading) {
    return (
      <div className={styles.loadingWrap}>
        <Spin size="large" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Empty description="暂无任务" />
      </div>
    );
  }

  const cellCount = cells.length;
  const cellWidthPct = cellCount > 0 ? 100 / cellCount : 0;

  return (
    <div className={styles.container}>
      {/* 缩放控制 */}
      <div className={styles.toolbar}>
        <Radio.Group value={granularity} onChange={(e) => setGranularity(e.target.value as Granularity)}>
          <Radio.Button value="hour">按小时</Radio.Button>
          <Radio.Button value="day">按天</Radio.Button>
          <Radio.Button value="week">按周</Radio.Button>
        </Radio.Group>
      </div>

      <div className={styles.timelineWrapper}>
        {/* 表头 */}
        <div className={styles.headerRow}>
          <div className={styles.taskLabelHeader}>任务</div>
          <div className={styles.timelineHeader}>
            {cells.map((cell, idx) => {
              const isToday = granularity === 'day' && cell.isSame(dayjs(), 'day');
              const isWeekendDay = granularity === 'day' && isWeekend(cell);
              return (
                <div
                  key={idx}
                  className={`${styles.timeCell} ${isWeekendDay ? styles.timeCellWeekend : ''} ${
                    isToday ? styles.timeCellToday : ''
                  }`}
                  style={{ width: `${cellWidthPct}%` }}
                >
                  {formatCellLabel(cell, granularity)}
                </div>
              );
            })}
          </div>
        </div>

        {/* 任务行 */}
        <div className={styles.body}>
          {tasks.map((task) => {
            const barStyle = getTaskBarStyle(task, start, end);
            const progress = getProgressPercent(task.status);
            const barColor = getBarColor(task);
            const isCancelled = task.status === 'CANCELLED';

            // 里程碑
            const milestones: { percent: number; icon: string; color: string; title: string }[] = [];
            const createdPct = getMilestonePercent(task.createdAt, start, end);
            if (createdPct !== null) milestones.push({ percent: createdPct, icon: '⊙', color: '#8c8c8c', title: '创建' });
            const claimedPct = getMilestonePercent(task.claimedAt, start, end);
            if (claimedPct !== null) milestones.push({ percent: claimedPct, icon: '◉', color: '#1890ff', title: '认领' });
            const startedPct = getMilestonePercent(task.startedAt, start, end);
            if (startedPct !== null) milestones.push({ percent: startedPct, icon: '◉', color: '#722ed1', title: '开始' });
            const completedPct = getMilestonePercent(task.completedAt, start, end);
            if (completedPct !== null) milestones.push({ percent: completedPct, icon: '★', color: '#52c41a', title: '完成' });
            if (task.isOverdue) {
              const overduePct = getMilestonePercent(task.dueAt, start, end);
              if (overduePct !== null) milestones.push({ percent: overduePct, icon: '⚠', color: '#ff4d4f', title: '逾期' });
            }

            const tooltipContent = (
              <div>
                <div style={{ fontWeight: 600, marginBottom: designTokens.spacing02 }}>{task.title}</div>
                <div style={{ fontSize: designTokens.fontSizeCaption, color: '#8c8c8c' }}>
                  状态：{STATUS_LABEL_MAP[task.status] ?? task.status}
                </div>
                <div style={{ fontSize: designTokens.fontSizeCaption, color: '#8c8c8c' }}>
                  截止：{dayjs(task.dueAt).format('MM-DD HH:mm')}
                </div>
                <div style={{ fontSize: designTokens.fontSizeCaption, color: '#8c8c8c' }}>
                  进度：{progress}%
                </div>
              </div>
            );

            return (
              <div key={task.id} className={styles.row}>
                {/* 任务标签 */}
                <div
                  className={`${styles.taskLabel} ${styles.taskLabelClickable}`}
                  onClick={() => onTaskClick(task)}
                >
                  <div className={styles.taskTitle} title={task.title}>
                    {task.title}
                  </div>
                  <span
                    className={styles.priorityTag}
                    style={{
                      color: PRIORITY_COLOR_MAP[task.priority] ?? '#8c8c8c',
                      backgroundColor: `${PRIORITY_COLOR_MAP[task.priority] ?? '#8c8c8c'}15`,
                      border: `1px solid ${PRIORITY_COLOR_MAP[task.priority] ?? '#8c8c8c'}40`,
                    }}
                  >
                    {PRIORITY_LABEL_MAP[task.priority] ?? task.priority}
                  </span>
                </div>

                {/* 时间轴区域 */}
                <div className={styles.timelineArea}>
                  {cells.map((cell, idx) => {
                    const isWeekendDay = granularity === 'day' && isWeekend(cell);
                    return (
                      <div
                        key={idx}
                        className={`${styles.timeCellBody} ${isWeekendDay ? styles.timeCellBodyWeekend : ''}`}
                        style={{ width: `${cellWidthPct}%` }}
                      />
                    );
                  })}

                  {/* 今日线 */}
                  {todayPercent !== null && (
                    <div
                      className={styles.todayLine}
                      style={{ left: `${todayPercent}%` }}
                    >
                      <span className={styles.todayLabel}>今天</span>
                    </div>
                  )}

                  {/* 任务条形 */}
                  {barStyle && (
                    <Tooltip title={tooltipContent}>
                      <div
                        className={`${styles.taskBar} ${isCancelled ? styles.taskBarCancelled : ''}`}
                        style={{
                          left: `${barStyle.left}%`,
                          width: `${Math.max(barStyle.width, 0.5)}%`,
                          backgroundColor: `${barColor}20`,
                          border: `1px solid ${barColor}`,
                        }}
                        onClick={() => onTaskClick(task)}
                      >
                        <div
                          className={styles.taskBarFill}
                          style={{
                            width: `${progress}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    </Tooltip>
                  )}

                  {/* 里程碑 */}
                  {milestones.map((m, idx) => (
                    <Tooltip key={idx} title={m.title}>
                      <div
                        className={styles.milestone}
                        style={{ left: `${m.percent}%`, color: m.color }}
                      >
                        {m.icon}
                      </div>
                    </Tooltip>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
