import { PageTabs , PageContainer} from '@pane/web-core';
import React from 'react';

import SystemHealthPage from './SystemHealthPage';
import UsageStatsPage from './UsageStatsPage';

const OperationsMonitorPage: React.FC = () => (
  <PageContainer>
    <PageTabs defaultActiveKey="usage-stats" items={[
      { key: 'usage-stats', label: '使用统计', children: <UsageStatsPage /> },
      { key: 'system-health', label: '系统健康', children: <SystemHealthPage /> },
    ]} />
  </PageContainer>
);

export default OperationsMonitorPage;
