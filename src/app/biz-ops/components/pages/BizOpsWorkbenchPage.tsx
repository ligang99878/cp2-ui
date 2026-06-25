import { CapsuleTabs } from '@pane/web-core';
import React from 'react';

import { DashboardPageContent } from './DashboardPage';
import { WorkbenchPageContent } from './WorkbenchPage';
import { PerformancePageContent } from './PerformancePage';

/**
 * 运营看板统一入口：胶囊 TAB 切换工作台 / 绩效看板 / 管理仪表盘。
 *
 * 原独立路由 /boss-dashboard、/biz-ops/workbench、/biz-ops/performance、/biz-ops/dashboard
 * 保留，用于向后兼容/直达。
 */
export default function BizOpsWorkbenchPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'workbench',
          label: '工作台',
          children: <WorkbenchPageContent />,
        },
        {
          key: 'performance',
          label: '绩效看板',
          children: <PerformancePageContent />,
        },
        {
          key: 'dashboard',
          label: '管理仪表盘',
          children: <DashboardPageContent />,
        },
      ]}
    />
  );
}
