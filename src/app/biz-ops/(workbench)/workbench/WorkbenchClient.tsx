import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function WorkbenchRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'workbench', label: '工作台', componentKey: 'WorkbenchPage' });
  }, [openTab]);
  return null;
}
