import { CapsuleTabs, PaneCard } from '@pane/web-core';

import MaterialRequisitionsPage from './MaterialRequisitionsPage';
import StockCountsPage from './StockCountsPage';
import StockTransfersPage from './StockTransfersPage';

/**
 * InventoryAdjustmentWorkstation（库存调整工作台）
 * Tabs: 调拨单 | 盘点单 | 领料单
 */
export default function InventoryAdjustmentWorkstation() {
  const items = [
    { key: 'stock-transfers', label: '调拨单', children: <PaneCard className="panel-content"><StockTransfersPage /></PaneCard> },
    { key: 'stock-counts', label: '盘点单', children: <PaneCard className="panel-content"><StockCountsPage /></PaneCard> },
    { key: 'material-requisitions', label: '领料单', children: <PaneCard className="panel-content"><MaterialRequisitionsPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
