import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export function PurchaseOrdersPageClient() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'purchase-orders', label: '采购订单', componentKey: 'PurchaseOrdersPage' });
  }, [openTab]);
  return null;
}
