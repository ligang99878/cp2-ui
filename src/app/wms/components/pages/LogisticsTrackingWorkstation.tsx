import { CapsuleTabs, PaneCard } from '@pane/web-core';

import DamageClaimsPage from './DamageClaimsPage';
import PkgDeliveryConfirmationsPage from './PkgDeliveryConfirmationsPage';
import ShippingOrdersListPage from './ShippingOrdersListPage';

/**
 * LogisticsTrackingWorkstation（物流配送工作台）
 * Tabs: 物流单 | 包装签收 | 损坏索赔
 */
export default function LogisticsTrackingWorkstation() {
  const items = [
    { key: 'shipping-orders', label: '物流单', children: <PaneCard className="panel-content"><ShippingOrdersListPage /></PaneCard> },
    { key: 'pkg-delivery-confirmations', label: '包装签收', children: <PaneCard className="panel-content"><PkgDeliveryConfirmationsPage /></PaneCard> },
    { key: 'damage-claims', label: '损坏索赔', children: <PaneCard className="panel-content"><DamageClaimsPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
