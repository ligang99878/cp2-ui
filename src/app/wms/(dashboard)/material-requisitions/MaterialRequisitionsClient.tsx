import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function MaterialRequisitionsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'material-requisitions', label: '领料单', componentKey: 'MaterialRequisitionsPage' });
  }, [openTab]);
  return null;
}
