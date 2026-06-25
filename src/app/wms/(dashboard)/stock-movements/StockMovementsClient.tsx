import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function StockMovementsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-movements', label: '库存流水', componentKey: 'StockMovementsPage' });
  }, [openTab]);
  return null;
}
