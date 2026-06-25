import React from 'react';

import { TemperingTaskCard } from './TemperingTaskCard';
import type { TemperingTaskItem, TemperingTaskPiece } from './TemperingTaskCard';
import styles from './TemperingTaskList.module.css';

// ── Mock data generation ──

const PROCESS_FLOWS = [
  { flow: '1-切割-精磨-钢化-中空', highlights: ['精磨'] },
  { flow: '2-切割-磨边-钢化-中空', highlights: [] },
  { flow: '3-切割-精磨-钢化-包装', highlights: ['精磨'] },
  { flow: '4-切割-磨边-钢化-中空', highlights: [] },
  { flow: '5-切割-精磨-打孔-钢化', highlights: ['精磨'] },
];

const RACK_NUMBERS = ['A1架', 'A3架', 'B2架', 'B5架', 'C1架', 'C3架', 'C7架', 'D2架'];

const PRODUCTS = [
  { name: '5+12A+5单银low-e', material: '12mmlow-e玻璃' },
  { name: '6+12A+6白玻', material: '6mm白玻' },
  { name: '8+12A+8Low-e', material: '8mmLow-e玻璃' },
  { name: '5+9A+5普通', material: '5mm普通玻璃' },
  { name: '6+9A+6钢化', material: '6mm钢化玻璃' },
];

const CUSTOMERS = ['王总', '李总', '张总', '赵总', '刘总'];

function generateMockPieces(taskId: number) {
  const count = 3 + (taskId % 3);
  const baseWidth = 2440;
  const baseHeight = 1830;
  return Array.from({ length: count }).map((_, j) => ({
    id: j + 1,
    dimensions: `${baseWidth - j * 200}×${baseHeight - j * 150}`,
    count: 1 + ((taskId + j) % 2),
  }));
}

function generateMockTasks(statusFilter: string): TemperingTaskItem[] {
  const statusMap: Record<string, TemperingTaskItem['status'] | undefined> = {
    all: undefined,
    executing: 'in_progress',
    pending: 'not_started',
    finished: 'completed',
  };

  const targetStatus = statusMap[statusFilter];
  const statuses: TemperingTaskItem['status'][] = ['in_progress', 'not_started', 'completed'];

  // Distribution: 6 in_progress, 5 not_started, 9 completed
  const statusCounts: Record<TemperingTaskItem['status'], number> = {
    in_progress: 6,
    not_started: 5,
    completed: 9,
  };

  const list: TemperingTaskItem[] = [];
  let id = 1;

  for (const status of statuses) {
    if (targetStatus && status !== targetStatus) continue;

    const count = statusCounts[status];
    for (let i = 0; i < count; i++) {
      const flowConfig = PROCESS_FLOWS[(id - 1) % PROCESS_FLOWS.length]!;
      const productConfig = PRODUCTS[(id - 1) % PRODUCTS.length]!;
      const rack = RACK_NUMBERS[(id - 1) % RACK_NUMBERS.length] ?? '';
      const customer = CUSTOMERS[(id - 1) % CUSTOMERS.length] ?? '';

      const totalPieces = 50 + id * 3;
      let cutPieces = 0;
      let brokenPieces = 0;

      if (status === 'in_progress') {
        cutPieces = Math.floor(totalPieces * (0.2 + i * 0.15));
        brokenPieces = i + 1;
      } else if (status === 'completed') {
        cutPieces = totalPieces;
        brokenPieces = i > 0 ? i : 0;
      }

      list.push({
        id,
        processFlow: flowConfig.flow,
        rackNo: rack,
        highlightSteps: flowConfig.highlights,
        status,
        stats: {
          cut: cutPieces,
          broken: brokenPieces,
          total: totalPieces,
        },
        product: productConfig.name,
        orderNo: `1234567890${String(id).padStart(2, '0')}`,
        customer,
        pieces: generateMockPieces(id),
        priority: id <= 3 ? 'required' : 'optional',
        material: productConfig.material,
      });

      id++;
    }
  }

  return list;
}

export type { TemperingTaskItem, TemperingTaskPiece };

interface TemperingTaskListProps {
  statusFilter?: string;
  tasks?: TemperingTaskItem[];
  onReportDamage?: (task: TemperingTaskItem, piece: TemperingTaskPiece) => void;
  onHandover?: (task: TemperingTaskItem) => void;
}

export const TemperingTaskList: React.FC<TemperingTaskListProps> = ({
  statusFilter = 'all',
  tasks,
  onReportDamage,
  onHandover,
}) => {
  const allTasks = tasks || generateMockTasks(statusFilter);
  const displayTasks = allTasks.slice(0, 20);

  return (
    <div className={styles.list}>
      {displayTasks.map((task) => (
        <TemperingTaskCard
          key={task.id}
          task={task}
          onReportDamage={onReportDamage}
          onHandover={onHandover}
        />
      ))}
    </div>
  );
};