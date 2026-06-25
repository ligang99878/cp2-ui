import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function IamOperationLogsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'iam-operation-logs', label: '操作日志', componentKey: 'OperationLogsPage' });
  }, [openTab]);
  return null;
}
