import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function DispatchInstructionDetailRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    openTab({
      key: `dispatch-instructions:detail:${params.id}`,
      label: '发货指令详情',
      componentKey: 'DispatchInstructionDetailPage',
      params: { id: params.id },
    });
  }, [openTab, params.id]);
  return null;
}
