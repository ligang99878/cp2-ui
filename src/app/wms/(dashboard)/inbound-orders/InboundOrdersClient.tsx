import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function InboundOrdersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'inbound-orders', label: '入库单', componentKey: 'InboundOrdersPage' });
  }, [openTab]);
  return null;
}
