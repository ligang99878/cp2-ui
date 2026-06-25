import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function ShippingCostRecordsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'shipping-cost-records', label: '费用管理', componentKey: 'ShippingCostRecordsPage' });
  }, [openTab]);
  return null;
}
