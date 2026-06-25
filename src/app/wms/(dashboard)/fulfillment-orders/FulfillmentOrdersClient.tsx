import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function FulfillmentOrdersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'fulfillment-orders', label: '备货工单', componentKey: 'FulfillmentOrdersPage' });
  }, [openTab]);
  return null;
}
