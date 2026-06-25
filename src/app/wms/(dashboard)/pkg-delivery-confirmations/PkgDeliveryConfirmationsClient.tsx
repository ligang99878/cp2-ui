import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PkgDeliveryConfirmationsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'pkg-delivery-confirmations', label: '包装签收', componentKey: 'PkgDeliveryConfirmationsPage' });
  }, [openTab]);
  return null;
}
