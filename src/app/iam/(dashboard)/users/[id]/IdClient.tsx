import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function IamUserDetailRoutePage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] ?? '' : '';
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: `users:detail:${id}`, label: '用户详情', componentKey: 'UserDetailPage', params: { id } });
  }, [openTab, id]);
  return null;
}
