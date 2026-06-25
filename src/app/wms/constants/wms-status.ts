/**
 * WMS（仓储物流）模块状态/类型映射常量集
 *
 * 用途：统一各列表页/详情页所需的「状态-颜色-标签」映射，避免在多个页面中重复定义。
 * 约束：
 *  1. 仅做提取重构，键值与原页面定义保持完全一致；
 *  2. 部分实体存在细微差异（如 FulfillmentOrder 列表页 vs 详情页 packing/packed 标签不同），
 *     已按实体拆分为独立常量并在各自 JSDoc 中注明差异来源；
 *  3. 颜色取值参考 Ant Design Tag 内置色板。
 */

/** 单条状态/类型元数据（color：Ant Design Tag 颜色；label：中文显示文案） */
export interface StatusMeta {
  color: string;
  label: string;
}

/** 状态/类型映射通用类型 */
export type StatusMap = Record<string, StatusMeta>;

// ---------------------------------------------------------------------------
// 采购域（Purchase Domain）
// ---------------------------------------------------------------------------

/**
 * 采购订单状态映射（PurchaseOrdersPage 列表页使用）
 * - 列表页将 submitted 显示为「已提交」（贴近一线操作员视角）。
 * - 详情页将 submitted 显示为「待审批」（见 PURCHASE_ORDER_DETAIL_STATUS_MAP）。
 *   差异沿用现有页面，本次仅做提取重构。
 */
export const PURCHASE_ORDER_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  submitted: { color: 'processing', label: '已提交' },
  approved: { color: 'success', label: '已批准' },
  receiving: { color: 'processing', label: '收货中' },
  completed: { color: 'success', label: '已完成' },
  closed: { color: 'default', label: '已关闭' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/**
 * 采购订单状态映射（PurchaseOrderDetailPage 详情页使用）
 * - 与 PURCHASE_ORDER_STATUS_MAP 仅在 submitted 标签上有差异（待审批 vs 已提交）。
 */
export const PURCHASE_ORDER_DETAIL_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  submitted: { color: 'processing', label: '待审批' },
  approved: { color: 'success', label: '已批准' },
  receiving: { color: 'processing', label: '收货中' },
  completed: { color: 'success', label: '已完成' },
  closed: { color: 'default', label: '已关闭' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/**
 * 采购退货单状态映射（PurchaseReturnsPage 使用）
 * - submitted 此处显示为「已提交」，与采购订单语境不同，请勿合并。
 */
export const PURCHASE_RETURN_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  submitted: { color: 'processing', label: '已提交' },
  approved: { color: 'success', label: '已批准' },
  shipping: { color: 'processing', label: '发货中' },
  completed: { color: 'success', label: '已完成' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/** 采购退货类型映射（PurchaseReturnsPage 使用） */
export const PURCHASE_RETURN_TYPE_MAP: StatusMap = {
  quality: { color: 'red', label: '质量问题' },
  excess: { color: 'orange', label: '多发退回' },
  wrong: { color: 'volcano', label: '发错退回' },
  other: { color: 'default', label: '其他' },
};

/** 采购收货单状态映射（PurchaseReceiptsPage 使用） */
export const PURCHASE_RECEIPT_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待处理' },
  inspecting: { color: 'processing', label: '检验中' },
  completed: { color: 'success', label: '已完成' },
  rejected: { color: 'error', label: '已驳回' },
  cancelled: { color: 'default', label: '已取消' },
};

// ---------------------------------------------------------------------------
// 入库域（Inbound Domain）
// ---------------------------------------------------------------------------

/** 入库单状态映射（InboundOrdersPage、InboundOrderDetailPage 共用） */
export const INBOUND_ORDER_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  pending_approval: { color: 'processing', label: '待审批' },
  effective: { color: 'success', label: '已生效' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/** 入库类型映射（InboundOrdersPage 使用） */
export const INBOUND_TYPE_MAP: StatusMap = {
  purchase_in: { color: 'blue', label: '采购入库' },
  production_in: { color: 'cyan', label: '生产入库' },
  return_in: { color: 'orange', label: '退货入库' },
  outsourcing_in: { color: 'purple', label: '外协入库' },
  surplus_in: { color: 'green', label: '盘盈入库' },
  other_in: { color: 'default', label: '其他入库' },
};

// ---------------------------------------------------------------------------
// 出库域（Outbound Domain）
// ---------------------------------------------------------------------------

/** 出库单状态映射（OutboundOrdersPage、OutboundOrderDetailPage 共用） */
export const OUTBOUND_ORDER_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  pending_approval: { color: 'processing', label: '待审批' },
  effective: { color: 'success', label: '已生效' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/** 出库类型映射（OutboundOrdersPage 使用） */
export const OUTBOUND_TYPE_MAP: StatusMap = {
  delivery: { color: 'blue', label: '销售发货' },
  production_issue: { color: 'cyan', label: '生产领料' },
  outsourcing_shipment: { color: 'purple', label: '外协发料' },
  return_out: { color: 'orange', label: '采购退货' },
  scrap: { color: 'red', label: '报废出库' },
  quality_out: { color: 'volcano', label: '质检出库' },
  count_loss: { color: 'magenta', label: '盘亏出库' },
  other_out: { color: 'default', label: '其他出库' },
};

// ---------------------------------------------------------------------------
// 领料域（Material Requisition）
// ---------------------------------------------------------------------------

/** 领料申请单状态映射（MaterialRequisitionsPage 使用） */
/** 领料单类型映射（MaterialRequisitionsPage 使用） */
export const MATERIAL_REQUISITION_TYPE_MAP: StatusMap = {
  normal: { color: 'blue', label: '正常领料' },
  urgent: { color: 'red', label: '紧急领料' },
  supplement: { color: 'orange', label: '补料' },
};

export const MATERIAL_REQUISITION_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  submitted: { color: 'processing', label: '已提交' },
  approved: { color: 'success', label: '已批准' },
  over_issue_review: { color: 'warning', label: '超发审核' },
  rejected: { color: 'error', label: '已驳回' },
  issued: { color: 'success', label: '已发料' },
  partially_returned: { color: 'warning', label: '部分退料' },
  closed: { color: 'default', label: '已关闭' },
  voided: { color: 'default', label: '已作废' },
};

// ---------------------------------------------------------------------------
// 库存域（Stock Domain）
// ---------------------------------------------------------------------------

/** 调拨单类型映射（StockTransfersPage 使用） */
export const STOCK_TRANSFER_TYPE_MAP: StatusMap = {
  warehouse: { color: 'blue', label: '跨仓调拨' },
  location: { color: 'cyan', label: '库内移位' },
};

/** 调拨单状态映射（StockTransfersPage 使用） */
export const STOCK_TRANSFER_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  pending_approval: { color: 'processing', label: '待审批' },
  shipping: { color: 'processing', label: '运输中' },
  received: { color: 'warning', label: '已接收' },
  effective: { color: 'success', label: '已生效' },
  rejected: { color: 'error', label: '已驳回' },
  voided: { color: 'default', label: '已作废' },
};

/** 盘点单类型映射（StockCountsPage 使用） */
export const STOCK_COUNT_TYPE_MAP: StatusMap = {
  full: { color: 'blue', label: '全盘' },
  partial: { color: 'orange', label: '抽盘' },
  cycle: { color: 'cyan', label: '循环盘点' },
};

/** 盘点单状态映射（StockCountsPage 使用） */
export const STOCK_COUNT_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  counting: { color: 'processing', label: '盘点中' },
  counted: { color: 'warning', label: '已盘点' },
  confirmed: { color: 'success', label: '已确认' },
  cancelled: { color: 'default', label: '已取消' },
};

/** 库存预留类型映射（StockReservationsPage 使用） */
export const STOCK_RESERVATION_TYPE_MAP: StatusMap = {
  sales_order: { color: 'blue', label: '销售订单' },
  work_order: { color: 'orange', label: '工单' },
  delivery_plan: { color: 'purple', label: '发货计划' },
};

/** 库存预留状态映射（StockReservationsPage 使用） */
export const STOCK_RESERVATION_STATUS_MAP: StatusMap = {
  active: { color: 'green', label: '生效中' },
  consumed: { color: 'default', label: '已消耗' },
  released: { color: 'default', label: '已释放' },
  expired: { color: 'red', label: '已过期' },
};

/** 库存流水类型映射（StockMovementsPage 使用） */
export const STOCK_MOVEMENT_TYPE_MAP: StatusMap = {
  in: { color: 'green', label: '入库' },
  out: { color: 'red', label: '出库' },
  adjust: { color: 'orange', label: '调整' },
};

// ---------------------------------------------------------------------------
// 主数据/物料域
// ---------------------------------------------------------------------------

/** 本地件状态映射（LocalPartsPage 使用） */
export const LOCAL_PART_STATUS_MAP: StatusMap = {
  active: { color: 'green', label: '启用' },
  disabled: { color: 'default', label: '停用' },
};

// ---------------------------------------------------------------------------
// 发运域（Shipping Domain）
// ---------------------------------------------------------------------------

/**
 * 发运单状态映射（ShippingOrdersListPage、ShippingOrderDetailPage 共用）
 * - 注意：cancelled 在发运单中使用 'error' 颜色以突出异常取消，与采购收货单的 'default' 不同。
 */
export const SHIPPING_ORDER_STATUS_MAP: StatusMap = {
  loading: { color: 'processing', label: '装车中' },
  shipped: { color: 'blue', label: '已发车' },
  delivered: { color: 'success', label: '已送达' },
  closed: { color: 'default', label: '已关闭' },
  cancelled: { color: 'error', label: '已取消' },
};

// ---------------------------------------------------------------------------
// 调度域（Dispatch Domain）
// ---------------------------------------------------------------------------

/** 调度指令状态映射（DispatchInstructionsPage、DispatchInstructionDetailPage 共用） */
export const DISPATCH_INSTRUCTION_STATUS_MAP: StatusMap = {
  received: { color: 'processing', label: '已接收' },
  planning: { color: 'processing', label: '计划中' },
  partially_shipped: { color: 'warning', label: '部分发货' },
  completed: { color: 'success', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
};

/** 调度指令优先级映射（DispatchInstructionsPage、DispatchInstructionDetailPage 共用） */
export const DISPATCH_INSTRUCTION_PRIORITY_MAP: StatusMap = {
  urgent: { color: 'red', label: '紧急' },
  high: { color: 'orange', label: '高' },
  normal: { color: 'blue', label: '普通' },
  low: { color: 'default', label: '低' },
};

// ---------------------------------------------------------------------------
// 履约域（Fulfillment Domain）
// ---------------------------------------------------------------------------

/**
 * 履约单状态映射（FulfillmentOrdersPage 列表页使用）
 * - 注意：列表页将 packing/packed 标签显示为「包装中/包装完成」，
 *   而 FulfillmentOrderDetailPage 详情页显示为「备货中/备货完成」（见 FULFILLMENT_ORDER_DETAIL_STATUS_MAP）。
 *   差异来自现有页面，本次仅做提取重构，未做语义合并。
 */
export const FULFILLMENT_ORDER_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待处理' },
  picking: { color: 'processing', label: '拣货中' },
  packing: { color: 'processing', label: '包装中' },
  packed: { color: 'success', label: '包装完成' },
  loaded: { color: 'warning', label: '已装载' },
  shipped: { color: 'cyan', label: '已发运' },
  completed: { color: 'success', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
};

/**
 * 履约单状态映射（FulfillmentOrderDetailPage 详情页使用）
 * - 与 FULFILLMENT_ORDER_STATUS_MAP 仅在 packing/packed 标签上有差异（备货中/备货完成 vs 包装中/包装完成）。
 */
export const FULFILLMENT_ORDER_DETAIL_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待处理' },
  picking: { color: 'processing', label: '拣货中' },
  packing: { color: 'processing', label: '备货中' },
  packed: { color: 'success', label: '备货完成' },
  loaded: { color: 'warning', label: '已装载' },
  shipped: { color: 'cyan', label: '已发运' },
  completed: { color: 'success', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
};

/**
 * 履约单行项状态映射（FulfillmentOrderDetailPage 使用，仅含到 packed 阶段）
 * - packing 颜色为 'orange'，与单据级 'processing' 不同（行项专用色）。
 */
export const FULFILLMENT_ORDER_LINE_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待处理' },
  picking: { color: 'processing', label: '拣货中' },
  packing: { color: 'orange', label: '加工中' },
  packed: { color: 'success', label: '已完成' },
};

// ---------------------------------------------------------------------------
// 包装域（Packaging Domain）
// ---------------------------------------------------------------------------

/**
 * 包装订单状态映射（PackagingOrdersPage 使用）
 * - 当前键值与 FULFILLMENT_ORDER_STATUS_MAP 完全一致，但语义实体不同，按业务实体独立维护。
 */
export const PACKAGING_ORDER_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待处理' },
  picking: { color: 'processing', label: '拣货中' },
  packing: { color: 'processing', label: '包装中' },
  packed: { color: 'success', label: '包装完成' },
  loaded: { color: 'warning', label: '已装载' },
  shipped: { color: 'cyan', label: '已发运' },
  completed: { color: 'success', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
};

/** 包装签收单状态映射（PkgDeliveryConfirmationsPage 使用） */
export const PKG_DELIVERY_CONFIRMATION_STATUS_MAP: StatusMap = {
  pending: { color: 'processing', label: '待确认' },
  accepted: { color: 'success', label: '全部签收' },
  partial: { color: 'warning', label: '部分签收' },
  rejected: { color: 'error', label: '拒收' },
};

// ---------------------------------------------------------------------------
// 财务域（Finance Domain）
// ---------------------------------------------------------------------------

/** 应付账单状态映射（PayableBillsPage 使用） */
export const PAYABLE_BILL_STATUS_MAP: StatusMap = {
  unbilled: { color: 'default', label: '未出账' },
  confirmed: { color: 'processing', label: '已确认' },
  settling: { color: 'warning', label: '结算中' },
  completed: { color: 'success', label: '已完成' },
};

// ---------------------------------------------------------------------------
// 包装域补充（Packaging Domain — BOM / 记录 / 工报）
// ---------------------------------------------------------------------------

/** 包装 BOM 类型映射（PackagingBomsPage 使用） */
export const PACKAGING_BOM_TYPE_MAP: StatusMap = {
  planned: { color: 'blue', label: '计划' },
  actual: { color: 'green', label: '实际' },
};

/** 包装记录加工状态映射（PackagingRecordsPage 使用） */
export const PACKAGING_RECORD_PROCESS_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待加工' },
  in_progress: { color: 'processing', label: '加工中' },
  completed: { color: 'success', label: '已完成' },
};

/** 包装记录生命周期状态映射（PackagingRecordsPage 使用） */
export const PACKAGING_RECORD_LIFECYCLE_STATUS_MAP: StatusMap = {
  normal: { color: 'green', label: '正常' },
  damaged: { color: 'orange', label: '损坏' },
  scrapped: { color: 'red', label: '报废' },
  replaced: { color: 'purple', label: '已替换' },
};

/** 包装工报审核状态映射（PackagingWorkReportsPage 使用） */
export const PACKAGING_WORK_REPORT_AUDIT_STATUS_MAP: StatusMap = {
  pending: { color: 'default', label: '待审核' },
  approved: { color: 'success', label: '已通过' },
  rejected: { color: 'error', label: '已驳回' },
};

// ---------------------------------------------------------------------------
// 损坏理赔域（Damage Claim Domain）
// ---------------------------------------------------------------------------

/** 损坏类型元数据（含 emoji 图标，与通用 StatusMeta 不同） */
export interface DamageTypeMeta extends StatusMeta {
  /** Emoji 图标，用于损坏类型卡片选择器 */
  icon: string;
}

/** 损坏类型映射（DamageClaimsPage 使用） — 附带 icon 字段 */
export const DAMAGE_CLAIM_TYPE_MAP: Record<string, DamageTypeMeta> = {
  broken: { color: 'error', label: '破损', icon: '💔' },
  missing: { color: 'warning', label: '缺失', icon: '📦' },
  wrong: { color: 'orange', label: '错发', icon: '🔄' },
  other: { color: 'default', label: '其他', icon: '❓' },
};

/** 损坏理赔责任方映射（DamageClaimsPage 使用） */
export const DAMAGE_CLAIM_RESPONSIBLE_PARTY_MAP: StatusMap = {
  manufacturer: { color: 'purple', label: '生产方' },
  packager: { color: 'blue', label: '包装方' },
  carrier: { color: 'cyan', label: '承运方' },
  unknown: { color: 'default', label: '待定' },
};

/** 损坏理赔结算状态映射（DamageClaimsPage 使用） */
export const DAMAGE_CLAIM_SETTLEMENT_STATUS_MAP: StatusMap = {
  pending: { color: 'processing', label: '待处理' },
  settled: { color: 'success', label: '已结算' },
  rejected: { color: 'error', label: '已驳回' },
};

// ---------------------------------------------------------------------------
// 供应商台账 / 库存快照 / 库存批次
// ---------------------------------------------------------------------------

/** 供应商台账类型映射（SupplierLedgersPage 使用） */
export const SUPPLIER_LEDGER_TYPE_MAP: StatusMap = {
  purchase_receipt: { color: 'blue', label: '采购收货' },
  purchase_return: { color: 'orange', label: '采购退货' },
  payment: { color: 'green', label: '付款' },
  adjustment: { color: 'purple', label: '调整' },
};

/** 库存快照类型映射（StockSnapshotsPage 使用） */
export const STOCK_SNAPSHOT_TYPE_MAP: StatusMap = {
  daily: { color: 'blue', label: '日快照' },
  monthly: { color: 'green', label: '月快照' },
  yearly: { color: 'purple', label: '年快照' },
};

/** 库存批次状态映射（StockLevelsPage 使用） */
export const STOCK_LOT_STATUS_MAP: StatusMap = {
  normal: { color: 'green', label: '正常' },
  frozen: { color: 'blue', label: '冻结' },
  recalled: { color: 'orange', label: '已召回' },
  expired: { color: 'red', label: '已过期' },
};

// ---------------------------------------------------------------------------
// 运输费用记录域（Shipping Cost Domain）
// ---------------------------------------------------------------------------

/** 运输费用来源类型映射（ShippingCostRecordsPage 使用） */
export const SHIPPING_COST_RECORD_SOURCE_TYPE_MAP: StatusMap = {
  packaging: { color: 'purple', label: '包装费' },
  logistics: { color: 'blue', label: '物流费' },
  delivery: { color: 'cyan', label: '配送费' },
  claim: { color: 'orange', label: '索赔费' },
};

/**
 * 运输费用结算状态映射（ShippingCostRecordsPage 使用）
 * - 与 DAMAGE_CLAIM_SETTLEMENT_STATUS_MAP 完全不同（针对费用报销生命周期，不是理赔）。
 */
export const SHIPPING_COST_RECORD_SETTLEMENT_STATUS_MAP: StatusMap = {
  draft: { color: 'default', label: '草稿' },
  confirmed: { color: 'processing', label: '已确认' },
  invoiced: { color: 'warning', label: '已开票' },
  paid: { color: 'success', label: '已付款' },
};
