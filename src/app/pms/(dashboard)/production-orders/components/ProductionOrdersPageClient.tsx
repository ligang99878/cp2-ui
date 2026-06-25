import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export function ProductionOrdersPageClient() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'production-orders', label: '生产单管理', componentKey: 'ProductionOrdersPage' });
  }, [openTab]);
  return null;
}
