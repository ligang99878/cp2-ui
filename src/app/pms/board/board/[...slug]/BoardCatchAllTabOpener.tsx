import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

const PROCESS_LABEL_MAP: Record<string, string> = {
  grinding: '磨边',
  tempering: '钢化',
  hollow: '中空',
  drilling: '打孔',
  laminated: '夹胶',
  packaging: '包装',
};

export default function BoardCatchAllTabOpener() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ slug: string[] }>();
  const process = params.slug?.[0];

  useEffect(() => {
    const label = process ? (PROCESS_LABEL_MAP[process] || process) : '车间看板';
    openTab({ key: `board:${process || 'default'}`, label, componentKey: 'BoardWorkstationPage' });
  }, [openTab, process]);

  return null;
}
