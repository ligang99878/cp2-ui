import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export function IntelligentSchedulingPageClient() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'intelligent-scheduling', label: '优化排产', componentKey: 'IntelligentSchedulingPage' });
  }, [openTab]);
  return null;
}
