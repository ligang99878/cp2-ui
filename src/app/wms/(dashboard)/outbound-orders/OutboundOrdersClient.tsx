import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function OutboundOrdersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'outbound-orders', label: '出库单', componentKey: 'OutboundOrdersPage' });
  }, [openTab]);
  return null;
}
