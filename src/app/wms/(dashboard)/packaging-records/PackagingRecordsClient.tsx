import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PackagingRecordsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'packaging-records', label: '包装记录', componentKey: 'PackagingRecordsPage' });
  }, [openTab]);
  return null;
}
