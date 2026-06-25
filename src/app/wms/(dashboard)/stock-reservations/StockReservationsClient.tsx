import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function StockReservationsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-reservations', label: '库存预留', componentKey: 'StockReservationsPage' });
  }, [openTab]);
  return null;
}
