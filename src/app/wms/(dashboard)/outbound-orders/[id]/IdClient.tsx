import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function OutboundOrderDetailRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    openTab({
      key: `outbound-orders:detail:${params.id}`,
      label: params.id === 'NEW' ? '新建出库单' : '出库单详情',
      componentKey: 'OutboundOrderDetailPage',
      params: { id: params.id },
    });
  }, [openTab, params.id]);
  return null;
}
