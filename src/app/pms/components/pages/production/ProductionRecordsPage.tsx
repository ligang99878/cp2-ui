/**
 * 生产记录页 - 三视图融合工作台
 * 支持：产品树、工序看板、扁平任务列表三种视图切换
 * 支持 schemeId 参数按优化方案筛选
 */

import React from 'react';

import styles from './ProductionRecordsPage.module.css';
import ProductionWorkstation from './ProductionWorkstation';

interface ProductionRecordsPageProps {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string;
}

export default function ProductionRecordsPage(props: ProductionRecordsPageProps) {
  // 调试：打印传入的参数
  console.log('[ProductionRecordsPage] props:', props);

  return (
    <div className={styles.h100}>
      <div
        className={styles.flexCol}
      >
        {/* 三视图工作台 */}
        <ProductionWorkstation
          productionOrderId={props.productionOrderId}
          productionDetailId={props.productionDetailId}
          schemeId={props.schemeId}
        />
      </div>
    </div>
  );
}
