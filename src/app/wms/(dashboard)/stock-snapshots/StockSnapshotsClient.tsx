import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function StockSnapshotsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'stock-snapshots', label: '库存快照', componentKey: 'StockSnapshotsPage' });
  }, [openTab]);
  return null;
}
