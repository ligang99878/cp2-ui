import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function PackagingBomsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'packaging-boms', label: '包装 BOM', componentKey: 'PackagingBomsPage' });
  }, [openTab]);
  return null;
}
