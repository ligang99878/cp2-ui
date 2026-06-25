import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PerformanceRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'performance', label: '绩效看板', componentKey: 'PerformancePage' });
  }, [openTab]);
  return null;
}
