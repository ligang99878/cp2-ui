import React from 'react';

import { TaskCard } from './TaskCard';
import type { TaskStatus } from './TaskCard';
import styles from './TaskList.module.css';

export interface TaskItem {
  id: number;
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
}

const SPEC_CONFIG: Record<string, { title: string; area: number }> = {
  '5mm': { title: '5mm超白玻', area: 11125.6 },
  '6mm': { title: '6mm超白玻', area: 9832.4 },
  '7mm': { title: '7mm白玻', area: 8456.2 },
  '8mm': { title: '8mm超白玻', area: 7623.8 },
  '9mm': { title: '9mm钢化玻', area: 6890.5 },
};

// status filter: 'all' | 'executing' | 'pending' | 'finished'
const STATUS_MAP: Record<string, TaskStatus | undefined> = {
  all: undefined,
  executing: 'in_progress',
  pending: 'not_started',
  finished: 'completed',
};

function generateMockTasks(spec: string, statusFilter: string): TaskItem[] {
  const config = SPEC_CONFIG[spec] || SPEC_CONFIG['5mm'];
  const targetStatus = STATUS_MAP[statusFilter];

  const statusCounts: Record<string, Record<TaskStatus, number>> = {
    '5mm': { in_progress: 7, not_started: 5, completed: 8 },
    '6mm': { in_progress: 6, not_started: 6, completed: 8 },
    '7mm': { in_progress: 5, not_started: 7, completed: 8 },
    '8mm': { in_progress: 7, not_started: 6, completed: 7 },
    '9mm': { in_progress: 6, not_started: 5, completed: 9 },
  };

  const counts = statusCounts[spec] || statusCounts['5mm'];
  const list: TaskItem[] = [];
  let id = 1;

  const statuses: TaskStatus[] = ['in_progress', 'not_started', 'completed'];

  for (const status of statuses) {
    if (targetStatus && status !== targetStatus) continue;

    const count = counts![status];
    for (let i = 0; i < count; i++) {
      const groupTotal = 60 + id * 5;
      const pieceTotal = 50 + id * 3;

      let groupCurrent = 0;
      let pieceCurrent = 0;
      let broken = 0;

      if (status === 'in_progress') {
        groupCurrent = Math.floor(groupTotal * (0.2 + i * 0.15));
        pieceCurrent = Math.floor(pieceTotal * (0.15 + i * 0.1));
        broken = i + 1;
      } else if (status === 'completed') {
        groupCurrent = groupTotal;
        pieceCurrent = pieceTotal;
        broken = i > 0 ? i : 0;
      }
      // not_started: groupCurrent=0, pieceCurrent=0, broken=0

      list.push({
        id,
        title: config!.title,
        specs: `${2000 + id * 100}x${900 + id * 50}(1) | ${1800 + id * 80}x${850 + id * 30}(1)`,
        batch: `#PKG2024011${spec.replace('mm', '')}${String(id).padStart(3, '0')}`,
        progress: {
          group: { current: groupCurrent, total: groupTotal },
          piece: { current: pieceCurrent, total: pieceTotal },
        },
        area: config!.area + id * 100,
        broken,
        status,
        isRequired: id <= 2,
      });
      id++;
    }
  }

  return list;
}

interface TaskListProps {
  spec?: string;
  statusFilter?: string;
  tasks?: TaskItem[];
  onTaskClick?: (task: TaskItem) => void;
}

export const TaskList: React.FC<TaskListProps> = ({
  spec = '5mm',
  statusFilter = 'all',
  tasks,
  onTaskClick,
}) => {
  const allTasks = tasks || generateMockTasks(spec, statusFilter);
  // 每页显示 20 条（5列 x 4行）
  const displayTasks = allTasks.slice(0, 20);

  return (
    <div className={styles.padded}>
      <div className={styles.gridContainer}>
        {displayTasks.map((task) => (
          <TaskCard key={task.id} {...task} onClick={() => onTaskClick?.(task)} />
        ))}
      </div>
    </div>
  );
};
