/**
 * 采购域（Procurement Domain）状态/类型映射常量集
 *
 * 用途：统一各列表页/详情页所需的「状态-颜色-标签」映射，避免在多个页面中重复定义。
 * 约束：
 *  1. 仅做迁移重构，键值与原 wms-status.ts 中的采购相关常量保持完全一致；
 *  2. 部分实体存在细微差异（如 PurchaseOrder 列表页 vs 详情页 submitted 标签不同），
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
