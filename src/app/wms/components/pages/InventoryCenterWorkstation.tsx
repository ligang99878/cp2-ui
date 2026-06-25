import { CapsuleTabs, PaneCard } from '@pane/web-core';

import LocalPartsPage from './LocalPartsPage';
import MaterialRequisitionsPage from './MaterialRequisitionsPage';
import StockCountsPage from './StockCountsPage';
import StockLevelsPage from './StockLevelsPage';
import StockMovementsPage from './StockMovementsPage';
import StockReservationsPage from './StockReservationsPage';
import StockTransfersPage from './StockTransfersPage';

/**
 * InventoryCenterWorkstation（库存中心工作台）
 * 合并原「库存管理」与「库存调整」两个工作台
 * Tabs: 库存水位 | 库存流水 | 本地物料 | 库存预留 | 调拨单 | 盘点单 | 领料单
 */
export default function InventoryCenterWorkstation() {
  const items = [
    { key: 'stock-levels',          label: '库存水位', children: <PaneCard className="panel-content"><StockLevelsPage /></PaneCard> },
    { key: 'stock-movements',       label: '库存流水', children: <PaneCard className="panel-content"><StockMovementsPage /></PaneCard> },
    { key: 'local-parts',           label: '本地物料', children: <PaneCard className="panel-content"><LocalPartsPage /></PaneCard> },
    { key: 'stock-reservations',    label: '库存预留', children: <PaneCard className="panel-content"><StockReservationsPage /></PaneCard> },
    { key: 'stock-transfers',       label: '调拨单',   children: <PaneCard className="panel-content"><StockTransfersPage /></PaneCard> },
    { key: 'stock-counts',          label: '盘点单',   children: <PaneCard className="panel-content"><StockCountsPage /></PaneCard> },
    { key: 'material-requisitions', label: '领料单',   children: <PaneCard className="panel-content"><MaterialRequisitionsPage /></PaneCard> },
  ];

  return <CapsuleTabs items={items} />;
}
