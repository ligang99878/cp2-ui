import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function IamTenantsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'iam-tenants', label: '租户管理', componentKey: 'TenantsPage' });
  }, [openTab]);
  return null;
}
