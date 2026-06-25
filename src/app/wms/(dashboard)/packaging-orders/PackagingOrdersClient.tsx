import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PackagingOrdersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'packaging-orders', label: '包装工单', componentKey: 'PackagingOrdersPage' });
  }, [openTab]);
  return null;
}
