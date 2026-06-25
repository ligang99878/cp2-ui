import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PurchaseReceiptsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'purchase-receipts', label: '采购收货', componentKey: 'PurchaseReceiptsPage' });
  }, [openTab]);
  return null;
}
