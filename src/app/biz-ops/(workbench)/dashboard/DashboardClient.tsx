import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function DashboardRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'biz-ops-dashboard', label: '管理仪表盘', componentKey: 'BizOpsDashboardPage' });
  }, [openTab]);
  return null;
}
