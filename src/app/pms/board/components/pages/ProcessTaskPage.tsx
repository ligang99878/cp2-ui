import { Pagination, Button, Tabs } from 'antd';
import React, { useState } from 'react';

import { TaskDetailPage } from '../production-execution/TaskDetailPage';
import { TaskList } from '../production-execution/TaskList';
import type { TaskItem } from '../production-execution/TaskList';

import styles from './ProcessTaskPage.module.css';


export default function ProcessTaskPage() {
  const [activeStatus, setActiveStatus] = useState('all');
  const [activeSpec, setActiveSpec] = useState('5mm');
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const tabItems = [
    { key: 'all', label: '全部' },
    { key: 'executing', label: '执行中' },
    { key: 'pending', label: '未开始' },
    { key: 'finished', label: '已完成' },
  ];

  const specLabels = ['5mm(20)', '6mm(20)', '7mm(20)', '8mm(20)', '9mm(20)'];

  if (selectedTask) {
    return (
      <div className={styles.flexCol}>
        <TaskDetailPage task={selectedTask} onBack={() => setSelectedTask(null)} />
      </div>
    );
  }

  return (
    <div className={styles.flexCol2}>
      {/* Status Tabs */}
        <Tabs
          activeKey={activeStatus}
          onChange={setActiveStatus}
          type="line"
          items={tabItems}
          className={styles.mb0}
        />

        {/* Spec filter buttons */}
        <div className={styles.flexAlign}>
          {specLabels.map((label) => {
            const key = label.replace(/\(.*\)/, '');
            return (
              <Button
                key={key}
                type={activeSpec === key ? 'primary' : 'default'}
                size="small"
                onClick={() => setActiveSpec(key)}
              >
                {label}
              </Button>
            );
          })}
        </div>

        <TaskList spec={activeSpec} statusFilter={activeStatus} onTaskClick={setSelectedTask} />

        {/* Pagination */}
        <div className={styles.flexCenter}>
          <span className={styles.colored}>共120条</span>
          <Pagination
            total={120}
            pageSize={10}
            size="small"
            showQuickJumper
            showSizeChanger
          />
        </div>
    </div>
  );
}
