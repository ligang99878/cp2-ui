import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function DashboardRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'dashboard', label: '仪表盘', componentKey: 'DashboardPage' });
  }, [openTab]);
  return null;
}
