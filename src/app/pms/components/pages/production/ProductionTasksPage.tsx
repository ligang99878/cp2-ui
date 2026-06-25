/**
 * 生产记录页 - 三视图融合工作台
 * 支持：产品树、工序看板、扁平任务列表三种视图切换
 */

import React from 'react';

import styles from './ProductionTasksPage.module.css';
import ProductionWorkstation from './ProductionWorkstation';

export default function ProductionTasksPage() {
  return (
    <div className={styles.h100}>
      <div
        className={styles.flexCol}
      >
        {/* 三视图工作台 */}
        <ProductionWorkstation />
      </div>
    </div>
  );
}