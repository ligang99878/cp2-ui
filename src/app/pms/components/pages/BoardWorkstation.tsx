import { CapsuleTabs } from '@pane/web-core';
import BoardOverviewPage from '../../board/components/pages/BoardOverviewPage';
import ProcessTaskPage from '../../board/components/pages/ProcessTaskPage';
import ProductionExecutionPage from '../../board/components/production-execution';

import TemperingTaskPage from '@/app/pms/board/components/pages/TemperingTaskPage';

export default function BoardWorkstation() {
  const items = [
    { key: 'cutting', label: '切割', children: <BoardOverviewPage /> },
    { key: 'grinding', label: '磨边', children: <ProcessTaskPage /> },
    { key: 'tempering', label: '钢化', children: <TemperingTaskPage /> },
    { key: 'hollow', label: '中空', children: <ProcessTaskPage /> },
    { key: 'drilling', label: '打孔', children: <ProcessTaskPage /> },
    { key: 'laminated', label: '夹胶', children: <ProcessTaskPage /> },
    { key: 'packaging', label: '包装', children: <ProcessTaskPage /> },
    { key: 'execution', label: '生产执行', children: <ProductionExecutionPage /> },
  ];
  return <CapsuleTabs items={items} />;
}
