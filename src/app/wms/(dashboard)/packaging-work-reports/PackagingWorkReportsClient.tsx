import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PackagingWorkReportsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'packaging-work-reports', label: '包装报工', componentKey: 'PackagingWorkReportsPage' });
  }, [openTab]);
  return null;
}
