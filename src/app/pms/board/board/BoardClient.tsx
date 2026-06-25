import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function BoardRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'board', label: '车间看板', componentKey: 'BoardWorkstationPage' });
  }, [openTab]);
  return null;
}
