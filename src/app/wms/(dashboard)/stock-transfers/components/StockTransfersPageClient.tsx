import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export function StockTransfersPageClient() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-transfers', label: '调拨单', componentKey: 'StockTransfersPage' });
  }, [openTab]);
  return null;
}
