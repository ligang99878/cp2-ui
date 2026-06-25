// ── 仓库状态 ──────────────────────────────────────────────────────
export const WAREHOUSE_STATUSES = ['active', 'disabled'] as const;
export type WarehouseStatus = (typeof WAREHOUSE_STATUSES)[number];

// ── 存储位置状态 ────────────────────────────────────────────────────
export const STORAGE_LOCATION_STATUSES = ['active', 'disabled', 'blocked'] as const;
export type StorageLocationStatus = (typeof STORAGE_LOCATION_STATUSES)[number];

// ── 批次状态 ──────────────────────────────────────────────────────
export const LOT_STATUSES = ['normal', 'frozen', 'recalled', 'expired'] as const;
export type LotStatus = (typeof LOT_STATUSES)[number];

// ── 库存流水类型 ──────────────────────────────────────────────────
export const MOVEMENT_TYPES = ['inbound', 'outbound', 'adjust', 'transfer_out', 'transfer_in'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

// ── 库存流水数量维度 ──────────────────────────────────────────────
export const QUANTITY_FIELDS = ['good', 'quarantine', 'defective', 'frozen', 'reserved'] as const;
export type QuantityField = (typeof QUANTITY_FIELDS)[number];

export const MOVEMENT_REASONS = [
  // in
  'purchase',
  'production',
  'return_in',
  'outsourcing_receipt',
  'transfer_in',
  'count_surplus',
  'material_return',
  'other_in',
  // out
  'delivery',
  'production_issue',
  'outsourcing_shipment',
  'return_out',
  'transfer_out',
  'count_loss',
  'scrap',
  'quality_out',
  'other_out',
  // adjust
  'count_adjust',
  'cost_adjust',
] as const;
export type MovementReason = (typeof MOVEMENT_REASONS)[number];

// ── 库存快照类型 ──────────────────────────────────────────────────
export const SNAPSHOT_TYPES = ['daily', 'monthly', 'yearly'] as const;
export type SnapshotType = (typeof SNAPSHOT_TYPES)[number];

// ── 来源单据类型 ──────────────────────────────────────────────────
export const REFERENCE_TYPES = [
  'inbound_order',
  'outbound_order',
  'stock_transfer',
  'stock_count',
  'material_requisition',
  'purchase_receipt',
  'purchase_return',
  'work_order',
  'outsourcing_order',
  'dispatch_instruction',
  'shipping_order',
  'fulfillment_order',
] as const;
export type ReferenceType = (typeof REFERENCE_TYPES)[number];

// ── 入库类型 & 状态 ──────────────────────────────────────────────
export const INBOUND_TYPES = [
  'purchase_in',
  'production_in',
  'return_in',
  'outsourcing_in',
  'material_return_in',
  'surplus_in',
  'other_in',
] as const;
export type InboundType = (typeof INBOUND_TYPES)[number];

export const INBOUND_STATUSES = [
  'draft',
  'pending_approval',
  'effective',
  'rejected',
  'voided',
] as const;
export type InboundStatus = (typeof INBOUND_STATUSES)[number];

/** 入库类型 → 中文标签 */
export const INBOUND_TYPE_LABELS: Record<InboundType, string> = {
  purchase_in: '采购入库',
  production_in: '生产入库',
  return_in: '退货入库',
  outsourcing_in: '外协入库',
  material_return_in: '退料入库',
  surplus_in: '盘盈入库',
  other_in: '其他入库',
};

/** 入库类型 → 是否默认自动生效 */
export const AUTO_EFFECTIVE_INBOUND_TYPES: Record<InboundType, boolean> = {
  purchase_in: false,
  production_in: true,
  return_in: false,
  outsourcing_in: false,
  material_return_in: true,
  surplus_in: true,
  other_in: false,
};

// ── 出库类型 & 状态 ──────────────────────────────────────────────
export const OUTBOUND_TYPES = [
  'delivery',
  'production_issue',
  'outsourcing_shipment',
  'return_out',
  'scrap',
  'quality_out',
  'count_loss',
  'other_out',
] as const;
export type OutboundType = (typeof OUTBOUND_TYPES)[number];

export const OUTBOUND_STATUSES = [
  'draft',
  'pending_approval',
  'effective',
  'rejected',
  'voided',
] as const;
export type OutboundStatus = (typeof OUTBOUND_STATUSES)[number];

/** 出库类型 → 是否默认自动生效 */
export const AUTO_EFFECTIVE_OUTBOUND_TYPES: Record<OutboundType, boolean> = {
  delivery: false,
  production_issue: true,
  outsourcing_shipment: false,
  return_out: false,
  scrap: false,
  quality_out: false,
  count_loss: true,
  other_out: false,
};

// ── 调拨类型 & 状态 ──────────────────────────────────────────────
export const TRANSFER_TYPES = ['warehouse', 'location'] as const;
export type TransferType = (typeof TRANSFER_TYPES)[number];

export const TRANSFER_STATUSES = [
  'draft',
  'pending_approval',
  'shipping',
  'received',
  'effective',
  'rejected',
  'voided',
] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

// ── 盘点类型 & 状态 ──────────────────────────────────────────────
export const COUNT_TYPES = ['full', 'partial', 'cycle'] as const;
export type CountType = (typeof COUNT_TYPES)[number];

export const COUNT_STATUSES = [
  'draft',
  'counting',
  'counted',
  'confirmed',
  'cancelled',
] as const;
export type CountStatus = (typeof COUNT_STATUSES)[number];

// ── 盘点调整状态 ──────────────────────────────────────────────────
export const ADJUSTMENT_STATUSES = ['pending', 'adjusted', 'skipped'] as const;
export type AdjustmentStatus = (typeof ADJUSTMENT_STATUSES)[number];

// ── 领料类型 & 状态 ──────────────────────────────────────────────
export const REQUISITION_TYPES = ['normal', 'urgent', 'supplement'] as const;
export type RequisitionType = (typeof REQUISITION_TYPES)[number];

export const REQUISITION_STATUSES = [
  'draft',
  'submitted',
  'approved',
  'over_issue_review',
  'rejected',
  'issued',
  'partially_returned',
  'closed',
  'voided',
] as const;
export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number];

// ── 预留类型 & 状态 ──────────────────────────────────────────────
export const RESERVATION_TYPES = [
  'sales_order',
  'work_order',
  'fulfillment_order',
  'material_requisition',
] as const;
export type ReservationType = (typeof RESERVATION_TYPES)[number];

export const RESERVATION_STATUSES = ['active', 'consumed', 'released', 'expired'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

// ── 入库类型 → 流水原因映射 ──────────────────────────────────────
export const INBOUND_TYPE_TO_MOVEMENT_REASON: Record<InboundType, MovementReason> = {
  purchase_in: 'purchase',
  production_in: 'production',
  return_in: 'return_in',
  outsourcing_in: 'outsourcing_receipt',
  material_return_in: 'material_return',
  surplus_in: 'count_surplus',
  other_in: 'other_in',
};

// ── 出库类型 → 流水原因映射 ──────────────────────────────────────
export const OUTBOUND_TYPE_TO_MOVEMENT_REASON: Record<OutboundType, MovementReason> = {
  delivery: 'delivery',
  production_issue: 'production_issue',
  outsourcing_shipment: 'outsourcing_shipment',
  return_out: 'return_out',
  scrap: 'scrap',
  quality_out: 'quality_out',
  count_loss: 'count_loss',
  other_out: 'other_out',
};

// ═══════════════════════════════════════════════════════════════════
// 采购 + 发货管理扩展常量
// ═══════════════════════════════════════════════════════════════════

// ── 本地物料状态 ─────────────────────────────────────────────────
export const LOCAL_PART_STATUSES = ['active', 'disabled'] as const;
export type LocalPartStatus = (typeof LOCAL_PART_STATUSES)[number];

// ── 采购订单状态 ─────────────────────────────────────────────────
export const PURCHASE_ORDER_STATUSES = [
  'draft', 'submitted', 'approved', 'receiving',
  'completed', 'closed', 'rejected', 'voided',
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

// ── 采购收货状态 ─────────────────────────────────────────────────
export const PURCHASE_RECEIPT_STATUSES = [
  'pending', 'inspecting', 'completed', 'rejected', 'cancelled',
] as const;
export type PurchaseReceiptStatus = (typeof PURCHASE_RECEIPT_STATUSES)[number];

// ── 采购退货状态 ─────────────────────────────────────────────────
export const PURCHASE_RETURN_STATUSES = [
  'draft', 'submitted', 'approved', 'shipping', 'completed', 'rejected', 'voided',
] as const;
export type PurchaseReturnStatus = (typeof PURCHASE_RETURN_STATUSES)[number];

// ── 采购退货类型 ─────────────────────────────────────────────────
export const PURCHASE_RETURN_TYPES = ['quality', 'excess', 'wrong', 'other'] as const;
export type PurchaseReturnType = (typeof PURCHASE_RETURN_TYPES)[number];

// ── PO 行验收状态 ───────────────────────────────────────────────
export const PO_LINE_RECEIVE_STATUSES = ['pending', 'partial', 'completed'] as const;
export type PoLineReceiveStatus = (typeof PO_LINE_RECEIVE_STATUSES)[number];

// ── 价格标准 ────────────────────────────────────────────────────
export const PRICE_STANDARDS = ['tax_excluded', 'tax_included'] as const;
export type PriceStandard = (typeof PRICE_STANDARDS)[number];

// ── 发货指令状态 ─────────────────────────────────────────────────
export const DISPATCH_INSTRUCTION_STATUSES = [
  'received',           // 已接收（上游推送后的初始状态）
  'planning',           // 正在制定发货计划
  'partially_shipped',  // 部分发货（已有部分发出但未全部完成）
  'completed',          // 全部发货完成
  'cancelled',          // 已取消
] as const;
export type DispatchInstructionStatus = (typeof DISPATCH_INSTRUCTION_STATUSES)[number];

// ── 发货指令优先级 ───────────────────────────────────────────────
export const DISPATCH_INSTRUCTION_PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export type DispatchInstructionPriority = (typeof DISPATCH_INSTRUCTION_PRIORITIES)[number];
