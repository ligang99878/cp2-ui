import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function LocalPartsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'local-parts', label: '本地物料', componentKey: 'LocalPartsPage' });
  }, [openTab]);
  return null;
}
