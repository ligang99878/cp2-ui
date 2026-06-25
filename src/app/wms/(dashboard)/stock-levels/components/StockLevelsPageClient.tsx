import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export function StockLevelsPageClient() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-levels', label: '库存水位', componentKey: 'StockLevelsPage' });
  }, [openTab]);
  return null;
}
