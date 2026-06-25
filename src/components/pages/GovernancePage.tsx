import { PageTabs } from '@pane/web-core';
import React from 'react';

import styles from './GovernancePage.module.css';
import MdmEventsPage from './MdmEventsPage';
import OperationsMonitorPage from './OperationsMonitorPage';

/**
 * 数据治理 — 入口页面
 *
 * 将变更事件、运营监控合并为单一入口，内部用 Tab 切换。
 */
const GovernancePage: React.FC = () => (
  <div className={styles.flexCol}>
    <PageTabs
      defaultActiveKey="events"
      items={[
        { key: 'events', label: '变更事件', children: <MdmEventsPage /> },
        { key: 'monitor', label: '运营监控', children: <OperationsMonitorPage /> },
      ]}
    />
  </div>
);

export default GovernancePage;
