import { CapsuleTabs } from '@pane/web-core';

import IntelligentSchedulingPage from './production/IntelligentSchedulingPage';
import ProductionBoardPage from './production/ProductionBoardPage';
import ProductionRecordsPage from './production/ProductionRecordsPage';
import SchemeManagementPage from './production/SchemeManagementPage';

/**
 * SchedulingExecutionWorkstation（排程执行工作台）
 * Tabs: 智能排程 | 方案管理 | 生产看板 | 生产记录
 */
export default function SchedulingExecutionWorkstation() {
  const items = [
    { key: 'intelligent-scheduling', label: '智能排程', children: <IntelligentSchedulingPage /> },
    { key: 'scheme-management', label: '方案管理', children: <SchemeManagementPage /> },
    { key: 'production-board', label: '生产看板', children: <ProductionBoardPage /> },
    { key: 'production-records', label: '生产记录', children: <ProductionRecordsPage /> },
  ];
  return <CapsuleTabs items={items} />;
}
