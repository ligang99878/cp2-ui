import { Pagination, Button } from 'antd';
import React, { useState, useEffect } from 'react';


import { ExecutionSidebar } from './ExecutionSidebar';
import { TaskDetailPage } from './TaskDetailPage';
import type { TaskItem } from './TaskList';
import { TaskList } from './TaskList';
import { useExecutionStore } from './store';

import { Tabs } from 'antd';
import { designTokens } from '@pane/web-core';


export default function ProductionExecutionPage() {
  const [activeStatus, setActiveStatus] = useState('all');
  const [activeSpec, setActiveSpec] = useState('5mm');
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const setSidebarCollapsed = useExecutionStore((s) => s.setSidebarCollapsed);

  useEffect(() => {
    setSidebarCollapsed(!!selectedTask);
  }, [selectedTask, setSidebarCollapsed]);

  const tabItems = [
    { key: 'all', label: '全部' },
    { key: 'executing', label: '执行中' },
    { key: 'pending', label: '未开始' },
    { key: 'finished', label: '已完成' },
  ];

  const specLabels = ['5mm(6)', '6mm(4)', '7mm(4)', '8mm(4)', '9mm(4)'];

  return (
    <div className="flex h-screen bg-[linear-gradient(90deg,designTokens.blue10_0%,designTokens.blue10_100%)]">
      <ExecutionSidebar />

      <div className="py-3 pr-3 flex-1 flex flex-col min-h-0">
        {selectedTask ? (
          <div className="bg-white rounded-md flex flex-col min-h-0 flex-1 overflow-hidden">
            <TaskDetailPage task={selectedTask} onBack={() => setSelectedTask(null)} />
          </div>
        ) : (
          <div className="bg-white p-4 rounded-md flex flex-col min-h-0 flex-1 overflow-hidden">
            {/* Status Tabs */}
            <Tabs
              activeKey={activeStatus}
              onChange={setActiveStatus}
              type="line"
              items={tabItems}
              className="!mb-0 [&_.ant-tabs-tab+.ant-tabs-tab]:ml-[10px]"
            />

            {/* Spec filter buttons */}
            <div className="bg-white py-4 flex items-center gap-[10px] flex-wrap">
              {specLabels.map((label) => {
                const key = label.replace(/\(.*\)/, '');
                return (
                  <Button
                    key={key}
                    type={activeSpec === key ? 'primary' : 'default'}
                    size="small"
                    className="rounded"
                    onClick={() => setActiveSpec(key)}
                  >
                    {label}
                  </Button>
                );
              })}
            </div>

            <TaskList onTaskClick={setSelectedTask} />

            {/* Pagination */}
            <div className="bg-white pl-3 pt-4 flex items-center justify-between">
              <span className="text-sm text-[designTokens.textPrimary]">共120条</span>
              <Pagination
                total={120}
                pageSize={10}
                size="small"
                showQuickJumper
                showSizeChanger
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
