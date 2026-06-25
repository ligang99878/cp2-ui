import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function ProductionBoardRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'production-board', label: '排产看板', componentKey: 'ProductionBoardPage' });
  }, [openTab]);
  return null;
}
