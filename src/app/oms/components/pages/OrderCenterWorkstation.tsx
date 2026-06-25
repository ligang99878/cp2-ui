import { CapsuleTabs, PaneCard } from '@pane/web-core';

import AIOrderPage from './AIOrderPage';
import CreateOrderPage from './CreateOrderPage';
import NewOrderPage from '../new-order/NewOrderPage';
import OrdersPage from './OrdersPage';
import SamplesPage from './SamplesPage';

/**
 * OrderCenterWorkstation（订单工作台）
 * Tabs: 销售订单 | 创建订单 | AI识别 | 样品
 *
 * 使用 TabsFullHeight wrapper 让 Tabs 链路全部 flex 撑满，避免子页面高度塌陷。
 */
export default function OrderCenterWorkstation() {
  const items = [
    { key: 'orders', label: '销售订单', children: <PaneCard className="panel-content"><OrdersPage /></PaneCard> },
    { key: 'new-order', label: '新建订单', children: <PaneCard className="panel-content"><NewOrderPage /></PaneCard> },
    { key: 'create-order', label: '创建订单', children: <PaneCard className="panel-content"><CreateOrderPage /></PaneCard> },
    { key: 'ai-order', label: 'AI识别', children: <PaneCard className="panel-content"><AIOrderPage /></PaneCard> },
    { key: 'samples', label: '样品', children: <PaneCard className="panel-content"><SamplesPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
