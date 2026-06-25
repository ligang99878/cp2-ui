import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function TenantDetailTabOpener() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] ?? '' : '';
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: `tenant:detail:${id}`, label: '租户详情', componentKey: 'TenantDetailPage', params: { id } });
  }, [openTab, id]);
  return null;
}
