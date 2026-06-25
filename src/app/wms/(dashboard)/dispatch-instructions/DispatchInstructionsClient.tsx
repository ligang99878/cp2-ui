import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function DispatchInstructionsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'dispatch-instructions', label: '发货指令', componentKey: 'DispatchInstructionsPage' });
  }, [openTab]);
  return null;
}
