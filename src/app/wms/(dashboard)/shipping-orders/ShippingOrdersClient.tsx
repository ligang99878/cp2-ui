import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function ShippingOrdersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'shipping-orders', label: '发运单', componentKey: 'ShippingOrdersListPage' });
  }, [openTab]);
  return null;
}
