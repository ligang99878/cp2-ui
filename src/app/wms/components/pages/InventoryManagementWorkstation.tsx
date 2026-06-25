import { CapsuleTabs, PaneCard } from '@pane/web-core';

import LocalPartsPage from './LocalPartsPage';
import StockLevelsPage from './StockLevelsPage';
import StockMovementsPage from './StockMovementsPage';
import StockReservationsPage from './StockReservationsPage';

/**
 * InventoryManagementWorkstation（库存管理工作台）
 * Tabs: 库存水位 | 库存流水 | 本地物料 | 库存预留
 */
export default function InventoryManagementWorkstation() {
  const items = [
    { key: 'stock-levels', label: '库存水位', children: <PaneCard className="panel-content"><StockLevelsPage /></PaneCard> },
    { key: 'stock-movements', label: '库存流水', children: <PaneCard className="panel-content"><StockMovementsPage /></PaneCard> },
    { key: 'local-parts', label: '本地物料', children: <PaneCard className="panel-content"><LocalPartsPage /></PaneCard> },
    { key: 'stock-reservations', label: '库存预留', children: <PaneCard className="panel-content"><StockReservationsPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
