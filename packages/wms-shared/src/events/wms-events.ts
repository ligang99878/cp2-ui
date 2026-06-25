import type { MovementType, MovementReason } from '../constants/wms.constants';

// ── 库存流水创建事件 ────────────────────────────────────────────
export interface StockMovementCreatedEvent {
  stockMovementId: string;
  tenantId: string;
  skuId: string;
  warehouseId: string;
  locationId: string;
  batchNo: string;
  quantity: number;
  movementType: MovementType;
  movementReason: MovementReason;
  /** 入库时的采购单价（仅入库类事件携带） */
  inboundUnitPrice?: number;
  referenceType?: string;
  referenceId?: string;
}

// ── 入库完成事件 ────────────────────────────────────────────────
export interface InboundCompletedEvent {
  tenantId: string;
  inboundOrderId: string;
  inboundCode: string;
  inboundType: string;
  warehouseId: string;
  lines: Array<{
    skuId: string;
    quantity: number;
    unitPrice: number;
    stockMovementId: string;
  }>;
}

// ── 出库完成事件 ────────────────────────────────────────────────
export interface OutboundCompletedEvent {
  tenantId: string;
  outboundOrderId: string;
  outboundCode: string;
  outboundType: string;
  warehouseId: string;
  lines: Array<{
    skuId: string;
    quantity: number;
    stockMovementId: string;
  }>;
}

// ── 领料出库完成事件 ────────────────────────────────────────────
export interface MaterialIssuedEvent {
  tenantId: string;
  materialRequisitionId: string;
  requisitionCode: string;
  workOrderId: string;
  warehouseId: string;
  lines: Array<{
    skuId: string;
    quantity: number;
  }>;
}

// ── 领料退回完成事件 ────────────────────────────────────────────
export interface MaterialReturnedEvent {
  tenantId: string;
  materialRequisitionId: string;
  requisitionCode: string;
  workOrderId: string;
  warehouseId: string;
  lines: Array<{
    skuId: string;
    quantity: number;
  }>;
}

// ── 调拨完成事件 ────────────────────────────────────────────────
export interface TransferCompletedEvent {
  tenantId: string;
  stockTransferId: string;
  transferCode: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  lines: Array<{
    skuId: string;
    quantity: number;
    outMovementId: string;
    inMovementId: string;
  }>;
}

// ── 盘点确认事件 ────────────────────────────────────────────────
export interface StockCountCompletedEvent {
  tenantId: string;
  stockCountId: string;
  countCode: string;
  warehouseId: string;
  lines: Array<{
    skuId: string;
    differenceQuantity: number;
    stockMovementId?: string;
  }>;
}

// ── 库存预警事件 ────────────────────────────────────────────────
export interface StockBelowSafetyEvent {
  tenantId: string;
  skuId: string;
  warehouseId: string;
  quantity: number;
  safetyStock: number;
}

export interface StockAboveMaxEvent {
  tenantId: string;
  skuId: string;
  warehouseId: string;
  quantity: number;
  maxStock: number;
}

export interface StockExpiringEvent {
  tenantId: string;
  skuId: string;
  batchNo: string;
  warehouseId: string;
  expiryDate: string;
}
