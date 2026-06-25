import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function ProductionRecordsSchemeRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    if (params.id) {
      openTab({
        key: `production-records:scheme:${params.id}`,
        label: '生产记录',
        componentKey: 'ProductionRecordsPage',
        params: { schemeId: params.id },
      });
    }
  }, [openTab, params.id]);
  return null;
}
