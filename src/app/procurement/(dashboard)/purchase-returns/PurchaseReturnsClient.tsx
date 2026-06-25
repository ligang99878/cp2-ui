import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PurchaseReturnsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'purchase-returns', label: '采购退货', componentKey: 'PurchaseReturnsPage' });
  }, [openTab]);
  return null;
}
