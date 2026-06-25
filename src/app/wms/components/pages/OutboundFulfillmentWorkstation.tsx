import { CapsuleTabs, PaneCard } from '@pane/web-core';

import DispatchInstructionsPage from './DispatchInstructionsPage';
import FulfillmentOrdersPage from './FulfillmentOrdersPage';
import OutboundOrdersPage from './OutboundOrdersPage';

/**
 * OutboundFulfillmentWorkstation（出库履约工作台）
 * Tabs: 出库单 | 备货工单 | 发货指令
 */
export default function OutboundFulfillmentWorkstation() {
  const items = [
    { key: 'outbound-orders', label: '出库单', children: <PaneCard className="panel-content"><OutboundOrdersPage /></PaneCard> },
    { key: 'fulfillment-orders', label: '备货工单', children: <PaneCard className="panel-content"><FulfillmentOrdersPage /></PaneCard> },
    { key: 'dispatch-instructions', label: '发货指令', children: <PaneCard className="panel-content"><DispatchInstructionsPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
