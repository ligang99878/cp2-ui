import { CapsuleTabs } from '@pane/web-core';

import PackagingBomsPage from './PackagingBomsPage';
import PackagingOrdersPage from './PackagingOrdersPage';
import PackagingRecordsPage from './PackagingRecordsPage';
import PackagingWorkReportsPage from './PackagingWorkReportsPage';

/**
 * PackagingWorkstation（包装管理工作台）
 * Tabs: 包装BOM | 包装工单 | 包装记录 | 包装报工
 */
export default function PackagingWorkstation() {
  const items = [
    { key: 'packaging-boms', label: '包装BOM', children: <PackagingBomsPage /> },
    { key: 'packaging-orders', label: '包装工单', children: <PackagingOrdersPage /> },
    { key: 'packaging-records', label: '包装记录', children: <PackagingRecordsPage /> },
    { key: 'packaging-work-reports', label: '包装报工', children: <PackagingWorkReportsPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
