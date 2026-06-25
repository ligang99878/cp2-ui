import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function OrderProgressRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'order-progress', label: '订单进度', componentKey: 'OrderProgressPage' });
  }, [openTab]);
  return null;
}
