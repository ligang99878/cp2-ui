import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function IamSuperAdminCrudRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'iam-super-admin-crud', label: '超级管理员维护', componentKey: 'SuperAdminCrudPage' });
  }, [openTab]);
  return null;
}
