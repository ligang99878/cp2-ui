import { UserOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { Tag, Progress, Badge } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useRef, useCallback } from 'react';

import styles from './KanbanBoard.module.css';
import { designTokens } from '@pane/web-core';

// ─── 类型定义 ──────────────────────────────────────────────────────────

interface Task {
  id: string;
  title: string;
  description?: string;
  taskType: string;
  status: string;
  priority: string;
  assigneeId?: string;
  sourceModule: string;
  sourceRef?: string;
  sourceLabel?: string;
  dueAt: string;
  isOverdue: boolean;
  claimedAt?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  template?: { name: string; code: string };
}

export interface KanbanBoardProps {
  tasks: Task[];
  loading: boolean;
  onTaskClick: (task: Task) => void;
  onStatusChange: (taskId: string, newStatus: string) => Promise<void>;
}

// ─── 常量映射 ──────────────────────────────────────────────────────────

const PRIORITY_COLOR_MAP: Record<string, string> = {
  URGENT: 'red',
  HIGH: 'orange',
  NORMAL: 'blue',
  LOW: 'default',
};

const PRIORITY_LABEL_MAP: Record<string, string> = {
  URGENT: '紧急',
  HIGH: '高',
  NORMAL: '普通',
  LOW: '低',
};

const TASK_TYPE_LABEL_MAP: Record<string, string> = {
  ORDER: '订单',
  PRODUCTION: '生产',
  WAREHOUSE: '仓储',
  QUALITY: '质检',
};

// 看板四列配置（不含 CANCELLED）
const COLUMNS: {
  status: string;
  label: string;
  color: string;         // 列头色条颜色
  badgeColor: string;    // antd Badge（徽章）颜色
}[] = [
  { status: 'PENDING',     label: '待处理',  color: '#8c8c8c', badgeColor: '#8c8c8c' },
  { status: 'CLAIMED',     label: '已认领',  color: '#1677ff', badgeColor: '#1677ff' },
  { status: 'IN_PROGRESS', label: '进行中',  color: '#722ed1', badgeColor: '#722ed1' },
  { status: 'COMPLETED',   label: '已完成',  color: '#52c41a', badgeColor: '#52c41a' },
];

// 允许的状态转换（严格顺序，不允许跳步或回退）
const ALLOWED_TRANSITIONS: Record<string, string> = {
  PENDING: 'CLAIMED',
  CLAIMED: 'IN_PROGRESS',
  IN_PROGRESS: 'COMPLETED',
};

// ─── SLA 倒计时计算 ────────────────────────────────────────────────────

function formatSlaCountdown(
  dueAt: string,
  isOverdue: boolean,
  status: string,
): { text: string; variant: 'normal' | 'urgent' | 'overdue' } {
  if (status === 'COMPLETED') {
    return { text: '已完成', variant: 'normal' };
  }

  const due = dayjs(dueAt);
  const now = dayjs();

  if (isOverdue || now.isAfter(due)) {
    const diffH = Math.abs(now.diff(due, 'hour'));
    const diffM = Math.abs(now.diff(due, 'minute')) % 60;
    const text = diffH > 0 ? `逾期 ${diffH}h${diffM > 0 ? diffM + 'm' : ''}` : `逾期 ${diffM}m`;
    return { text, variant: 'overdue' };
  }

  const totalMinutes = due.diff(now, 'minute');
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  let text: string;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    text = remH > 0 ? `${days}天${remH}h` : `${days}天`;
  } else if (hours > 0) {
    text = minutes > 0 ? `${hours}h${minutes}m` : `${hours}h`;
  } else {
    text = `${minutes}m`;
  }

  const variant = hours < 4 ? 'urgent' : 'normal';
  return { text: `剩余 ${text}`, variant };
}

// ─── 进度百分比计算 ────────────────────────────────────────────────────
// 根据任务状态推算进度百分比（无独立 progress 字段，按阶段估算）
function getProgressPercent(task: Task): number {
  switch (task.status) {
    case 'PENDING':     return 0;
    case 'CLAIMED':     return 25;
    case 'IN_PROGRESS': return 60;
    case 'COMPLETED':   return 100;
    default:            return 0;
  }
}

// ─── 单张任务卡片 ──────────────────────────────────────────────────────

interface TaskCardProps {
  task: Task;
  onTaskClick: (task: Task) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, taskId: string) => void;
}

function TaskCard({ task, onTaskClick, onDragStart }: TaskCardProps) {
  const [isDragging, setIsDragging] = useState(false);

  const { text: slaText, variant: slaVariant } = formatSlaCountdown(
    task.dueAt,
    task.isOverdue,
    task.status,
  );
  const progressPercent = getProgressPercent(task);

  const slaClass =
    slaVariant === 'overdue'
      ? styles.cardSlaOverdue
      : slaVariant === 'urgent'
        ? styles.cardSlaUrgent
        : styles.cardSla;

  return (
    <div
      className={`${styles.card} ${isDragging ? styles.cardDragging : ''}`}
      draggable
      onDragStart={(e) => {
        setIsDragging(true);
        onDragStart(e, task.id);
      }}
      onDragEnd={() => setIsDragging(false)}
      onClick={() => onTaskClick(task)}
    >
      {/* 标题 */}
      <div className={styles.cardTitle} title={task.title}>
        {task.title}
      </div>

      {/* 优先级 + 类型标签 */}
      <div className={styles.cardTags}>
        <Tag
          color={PRIORITY_COLOR_MAP[task.priority] ?? 'default'}
          style={{ marginRight: 0, fontSize: 11, lineHeight: '18px', padding: '0 4px' }}
        >
          {PRIORITY_LABEL_MAP[task.priority] ?? task.priority}
        </Tag>
        <Tag
          style={{ marginRight: 0, fontSize: 11, lineHeight: '18px', padding: '0 4px', color: '#595959', borderColor: '#d9d9d9' }}
        >
          {TASK_TYPE_LABEL_MAP[task.taskType] ?? task.taskType}
        </Tag>
      </div>

      {/* 负责人 + SLA 倒计时 */}
      <div className={styles.cardMeta}>
        <div className={styles.cardAssignee}>
          <UserOutlined style={{ fontSize: 11 }} />
          {task.assigneeId ? task.assigneeId : '未指派'}
        </div>
        <div className={slaClass}>
          <ClockCircleOutlined style={{ fontSize: 11, marginRight: designTokens.spacing02 }} />
          {slaText}
        </div>
      </div>

      {/* 进度条 */}
      <div className={styles.cardProgress}>
        <Progress
          percent={progressPercent}
          size="small"
          showInfo={false}
          strokeColor={
            task.status === 'COMPLETED'
              ? '#52c41a'
              : task.isOverdue
                ? '#ff4d4f'
                : undefined
          }
        />
      </div>
    </div>
  );
}

// ─── 看板主组件 ────────────────────────────────────────────────────────

export default function KanbanBoard({
  tasks,
  loading,
  onTaskClick,
  onStatusChange,
}: KanbanBoardProps) {
  // 当前拖拽的 taskId（任务 ID）
  const draggingTaskId = useRef<string | null>(null);
  // 当前高亮的列 status
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);

  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLDivElement>, taskId: string) => {
      draggingTaskId.current = taskId;
      e.dataTransfer.effectAllowed = 'move'; // 设置拖拽效果为移动
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>, targetStatus: string) => {
      e.preventDefault(); // 允许 drop（放置）
      // 检查是否为合法转换目标
      const srcTask = tasks.find((t) => t.id === draggingTaskId.current);
      if (!srcTask) return;
      const allowedTarget = ALLOWED_TRANSITIONS[srcTask.status];
      if (allowedTarget === targetStatus) {
        e.dataTransfer.dropEffect = 'move';
        setDragOverStatus(targetStatus);
      } else {
        e.dataTransfer.dropEffect = 'none';
      }
    },
    [tasks],
  );

  const handleDragLeave = useCallback(() => {
    setDragOverStatus(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>, targetStatus: string) => {
      e.preventDefault();
      setDragOverStatus(null);

      const taskId = draggingTaskId.current;
      draggingTaskId.current = null;
      if (!taskId) return;

      const srcTask = tasks.find((t) => t.id === taskId);
      if (!srcTask) return;

      const allowedTarget = ALLOWED_TRANSITIONS[srcTask.status];
      if (allowedTarget !== targetStatus) return; // 非法转换，忽略

      await onStatusChange(taskId, targetStatus);
    },
    [tasks, onStatusChange],
  );

  // 过滤 CANCELLED（已取消）任务，按列分组
  const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');

  const tasksByStatus = COLUMNS.reduce<Record<string, Task[]>>(
    (acc, col) => {
      acc[col.status] = activeTasks.filter((t) => t.status === col.status);
      return acc;
    },
    {},
  );

  return (
    <div className={styles.board} aria-busy={loading}>
      {COLUMNS.map((col) => {
        const colTasks = tasksByStatus[col.status] ?? [];
        const isDragOver = dragOverStatus === col.status;

        return (
          <div
            key={col.status}
            className={`${styles.column} ${isDragOver ? styles.columnDragOver : ''}`}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => void handleDrop(e, col.status)}
          >
            {/* 列头 */}
            <div className={styles.columnHeader}>
              <span
                className={styles.columnHeaderBar}
                style={{ backgroundColor: col.color }}
              />
              <span className={styles.columnTitle}>{col.label}</span>
              <Badge
                count={colTasks.length}
                style={{
                  backgroundColor: col.badgeColor,
                  fontSize: 11,
                  height: 18,
                  lineHeight: '18px',
                  minWidth: 18,
                  padding: '0 5px',
                }}
                showZero
              />
            </div>

            {/* 任务卡片列表 */}
            {colTasks.length === 0 ? (
              <div className={styles.emptyColumn}>暂无任务</div>
            ) : (
              colTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onTaskClick={onTaskClick}
                  onDragStart={handleDragStart}
                />
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}
