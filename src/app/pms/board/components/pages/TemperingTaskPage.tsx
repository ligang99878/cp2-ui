import { Tabs, Pagination, Button } from 'antd';
import React, { useState } from 'react';


import { TemperingTaskList } from '../tempering/TemperingTaskList';
import type { TemperingTaskItem, TemperingTaskPiece } from '../tempering/TemperingTaskList';

import styles from './TemperingTaskPage.module.css';

export default function TemperingTaskPage() {
  const [activeStatus, setActiveStatus] = useState('all');
  const [activeSpec, setActiveSpec] = useState('12mm');

  const tabItems = [
    { key: 'all', label: '全部' },
    { key: 'executing', label: '执行中' },
    { key: 'pending', label: '未开始' },
    { key: 'finished', label: '已完成' },
  ];

  const specLabels = ['12mm(6)', '6mm(5)', '8mm(5)', '5mm(4)', '5mm钢化(5)'];

  const handleReportDamage = (_task: TemperingTaskItem, _piece: TemperingTaskPiece) => {
    // TODO: connect to damage report API
  };

  const handleHandover = (_task: TemperingTaskItem) => {
    // TODO: connect to handover API
  };

  return (
    <div className={styles.pageContainer}>
      {/* Status Tabs */}
      <Tabs
        activeKey={activeStatus}
        onChange={setActiveStatus}
        type="line"
        items={tabItems}
        className={styles.statusTabs}
      />

      {/* Spec filter buttons */}
      <div className={styles.specFilterRow}>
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

      <TemperingTaskList
        statusFilter={activeStatus}
        onReportDamage={handleReportDamage}
        onHandover={handleHandover}
      />

      {/* Pagination */}
      <div className={styles.paginationFooter}>
        <span className={styles.totalCount}>共20条</span>
        <Pagination
          total={20}
          pageSize={10}
          size="small"
          showQuickJumper
          showSizeChanger
        />
      </div>
    </div>
  );
}