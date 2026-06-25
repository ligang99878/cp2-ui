import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function IamUsersRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'iam-users', label: '用户管理', componentKey: 'UsersPage' });
  }, [openTab]);
  return null;
}
