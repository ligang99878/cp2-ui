import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function IamTenantDetailRoutePage() {
  const params = useParams();
  const rawId = params.id;
  const id = typeof rawId === 'string' ? rawId : Array.isArray(rawId) ? rawId[0] : '';
  if (!id) return null;
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: `tenant:detail:${id}`, label: '租户详情', componentKey: 'TenantDetailPage', params: { id } });
  }, [openTab, id]);
  return null;
}
