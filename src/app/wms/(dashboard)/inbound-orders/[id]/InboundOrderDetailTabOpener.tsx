import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function InboundOrderDetailTabOpener() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    openTab({
      key: `inbound-orders:detail:${params.id}`,
      label: params.id === 'NEW' ? '新建入库单' : '入库单详情',
      componentKey: 'InboundOrderDetailPage',
      params: { id: params.id },
    });
  }, [openTab, params.id]);
  return null;
}
