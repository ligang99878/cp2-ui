import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function StockCountsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-counts', label: '盘点单', componentKey: 'StockCountsPage' });
  }, [openTab]);
  return null;
}
