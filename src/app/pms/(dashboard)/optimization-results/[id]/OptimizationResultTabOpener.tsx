import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function OptimizationResultTabOpener() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    if (params.id) {
      openTab({
        key: `optimization-results:detail:${params.id}`,
        label: '优化结果详情',
        componentKey: 'OptimizationResultDetailPage',
        params: { id: params.id },
      });
    }
  }, [openTab, params.id]);
  return null;
}
