import { CapsuleTabs, PaneCard } from '@pane/web-core';

import OrderProgressPage from './production/OrderProgressPage';
import OutsourceOrdersPage from './production/OutsourceOrdersPage';
import ProductionOrdersPage from './production/ProductionOrdersPage';

/**
 * ProductionOrdersWorkstation（订单计划工作台）
 * Tabs: 生产订单 | 外协订单 | 订单进度
 *
 * @param activeTab - 可选，指定初始激活的子 Tab key（由外部导航通过 tab params 传入）
 */
export default function ProductionOrdersWorkstation({ activeTab: _activeTab }: { activeTab?: string }) {
  const items = [
    { key: 'production-orders', label: '生产订单', children: <PaneCard className="panel-content"><ProductionOrdersPage /></PaneCard> },
    { key: 'outsource-orders', label: '外协订单', children: <PaneCard className="panel-content"><OutsourceOrdersPage /></PaneCard> },
    { key: 'order-progress', label: '订单进度', children: <PaneCard className="panel-content"><OrderProgressPage /></PaneCard> },
  ];
  return <CapsuleTabs items={items} />;
}
