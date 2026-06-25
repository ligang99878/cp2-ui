import { designTokens } from '@pane/web-core';
/**
 * 订单详情页面 - 常量配置（合并所有常量）
 *
 * 后端已改为 camelCase，不再需要 snake_case 映射。
 */

// ── 状态映射 ────────────────────────────────────────────────────────

export const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '待提交', color: 'default' },
  PENDING: { label: '待审批', color: 'processing' },
  APPROVED: { label: '待排产', color: 'cyan' },
  SCHEDULED: { label: '已排产', color: 'blue' },
  PRODUCING: { label: '生产中', color: 'warning' },
  PRODUCED: { label: '生产完成', color: 'purple' },
  COMPLETED: { label: '已完成', color: 'success' },
  CANCELLED: { label: '已取消', color: 'error' },
  VOIDED: { label: '已作废', color: 'error' },
  REJECTED: { label: '已驳回', color: 'error' },
  PRODUCTION_CONFIRM: { label: '待确认生产', color: 'warning' },
};

export const STATUS_TEXT_COLOR: Record<string, string> = {
  default: 'var(--text-placeholder)',
  processing: 'var(--interactive)',
  cyan: 'var(--chart-2)',
  blue: 'var(--interactive)',
  warning: 'var(--chart-5)',
  purple: 'var(--chart-6)',
  success: 'var(--chart-3)',
  error: 'var(--chart-1)',
};

export const PROGRESS_STATUSES = new Set<string>(['PRODUCING', 'PRODUCED', 'SCHEDULED', 'APPROVED']);

export const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_MAP).map(([key, val]) => [key, val.label]),
);

// ── 操作映射 ────────────────────────────────────────────────────────

export const ACTION_MAP: Record<string, { label: string; type?: 'primary' | 'danger' | 'dashed'; danger?: boolean; needsRemark?: boolean; endpoint: string }> = {
  SUBMIT: { label: '提交', type: 'primary', endpoint: 'submit' },
  APPROVE: { label: '审批', type: 'primary', endpoint: 'approve' },
  REJECT: { label: '驳回', danger: true, needsRemark: true, endpoint: 'reject' },
  SCHEDULE: { label: '排产', endpoint: 'schedule' },
  START_PRODUCTION: { label: '开始生产', endpoint: 'start-production' },
  COMPLETE_PRODUCTION: { label: '完成生产', endpoint: 'complete-production' },
  COMPLETE: { label: '完成', endpoint: 'complete' },
  CANCEL: { label: '作废', type: 'danger', endpoint: 'cancel' },
  ARCHIVE: { label: '归档', endpoint: 'archive' },
  COPY: { label: '复制', endpoint: '' },
  WITHDRAW: { label: '回退', endpoint: 'withdraw' },
  PAYMENT_IN: { label: '入账', type: 'primary', endpoint: 'payment-in' },
  REFUND: { label: '退款', type: 'danger', endpoint: 'refund' },
  DELETE: { label: '删除', type: 'dashed', danger: true, endpoint: 'delete' },
  CHANGE_DELIVERY_DATE: { label: '更改交期', endpoint: 'change-delivery-date' },
  CHANGE_PACKAGE: { label: '更改包装', endpoint: 'change-package' },
};

export const OPERATION_LABELS: Record<string, string> = {
  CREATE: '创建',
  SUBMIT: '提交',
  APPROVE: '审批',
  REJECT: '驳回',
  SCHEDULE: '排产',
  START_PRODUCTION: '开始生产',
  COMPLETE_PRODUCTION: '完成生产',
  COMPLETE: '完成',
  CANCEL: '作废',
  VOID: '作废',
  ARCHIVE: '归档',
  COPY: '复制',
  WITHDRAW: '回退',
  ROLLBACK: '回退',
  PAYMENT_IN: '入账',
  REFUND: '退款',
  DELETE: '删除',
  CHANGE_DELIVERY_DATE: '更改交期',
  CHANGE_PACKAGE: '更改包装',
  PUSH_NEXT: '下推',
};

// ── 日志类型映射 ────────────────────────────────────────────────────

export const LOG_TYPE_MAP: Record<string, { label: string; color: string }> = {
  STATUS_CHANGE: { label: '状态变更', color: 'processing' },
  AMOUNT_CHANGE: { label: '金额变更', color: 'warning' },
  DELIVERY_CHANGE: { label: '交期变更', color: 'cyan' },
  ITEM_CHANGE: { label: '明细变更', color: 'purple' },
};

export const LOG_ICON_MAP: Record<string, string> = {
  STATUS_CHANGE: '🔄',
  AMOUNT_CHANGE: '💰',
  DELIVERY_CHANGE: '📅',
  ITEM_CHANGE: '📦',
};

// ── 字段标签 ────────────────────────────────────────────────────────

export const FIELD_LABELS: Record<string, string> = {
  status: '订单状态',
  delivery_date: '交期',
  standard_price: '标准售价',
  deal_amount: '成交金额',
  customer_discount: '客户优惠',
  void_discount: '作废减免',
  delivery_discount: '交期折减',
  pending_amount: '未结清金额',
  received_amount: '已收款金额',
  deposit: '定金',
  remark: '备注',
  void_reason: '作废原因',
};

// ── 值翻译 ──────────────────────────────────────────────────────────

export const translateValue = (_field: string, value: string | null | undefined): string => {
  if (value == null || value === '') return '--';
  if (value === 'true') return '是';
  if (value === 'false') return '否';
  return String(value);
};

export const translateRemark = (value: string): string => {
  if (value == null || value === '') return '';
  if (value === 'true') return '是';
  if (value === 'false') return '否';
  return value;
};

// ── 卡片样式 ────────────────────────────────────────────────────────

export const CARD_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--background)',
  borderRadius: '4px',
  padding: '20px',
  marginBottom: '16px',
};

export const SECTION_TITLE: React.CSSProperties = {
  fontWeight: 600,
  fontSize: designTokens.fontSizeBodyLg,
  marginBottom: '16px',
  color: 'var(--text-primary)',
};

export const DETAIL_ROW_STYLE: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  padding: '12px 0',
  borderBottom: '1px solid var(--border)',
};

export const DETAIL_LABEL_STYLE: React.CSSProperties = {
  color: 'var(--text-secondary)',
  fontSize: designTokens.fontSizeHeading02,
  flexShrink: 0,
  width: '120px',
};

export const DETAIL_VALUE_STYLE: React.CSSProperties = {
  color: 'var(--text-primary)',
  fontSize: designTokens.fontSizeHeading02,
  textAlign: 'right' as const,
  flex: 1,
  wordBreak: 'break-word',
};

export const BLOCK_ROW: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  padding: '8px 0',
  borderBottom: '1px solid var(--border-subtle)',
};

export const BLOCK_LABEL: React.CSSProperties = {
  color: 'var(--text-secondary)',
  fontSize: designTokens.fontSizeBody,
  flexShrink: 0,
  width: '90px',
};

export const BLOCK_VALUE: React.CSSProperties = {
  color: 'var(--text-primary)',
  fontSize: designTokens.fontSizeBody,
  textAlign: 'right',
  flex: 1,
  wordBreak: 'break-word',
};

// ── 工具函数 ────────────────────────────────────────────────────────

export const toNumber = (value: unknown): number | null => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return isNaN(n) ? null : n;
};

export const formatCurrency = (value: number | null | undefined): string => {
  if (value == null || value === 0) return '--';
  return `¥${Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const formatPercentage = (value: number | null | undefined): string => {
  if (value == null) return '--';
  return `${value}%`;
};

/** 货币格式化（fmtCurrency 为 formatCurrency 的别名，供 SidebarPanels 等使用） */
export const fmtCurrency = formatCurrency;

/** 日期格式化 */
export const fmtDate = (value: string | number | Date | null | undefined): string => {
  if (!value) return '--';
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('zh-CN');
  } catch {
    return String(value);
  }
};

// ── 订单数据类型 ────────────────────────────────────────────────────

export interface OrderData {
  id: string;
  orderNo: string;
  status: string;
  partnerName?: string;
  partnerBrandName?: string;
  contactPerson?: string;
  contactPhone?: string;
  deliveryDate?: string;
  orderType?: string;
  priceExecStd?: string;
  taxRate?: number;
  minMeasureUnit?: string;
  standardPrice?: number;
  dealAmount?: number;
  customerDiscount?: number;
  voidDiscount?: number;
  deliveryDiscount?: number;
  pendingAmount?: number;
  receivedAmount?: number;
  receivedDeposit?: number;
  deposit?: number;
  progressPct?: number;
  patchInProgressCount?: number;
  replenishCount?: number;
  items?: Array<Record<string, unknown>>;
  remark?: string;
  logs?: Array<Record<string, unknown>>;
  // Seller / tenant info
  tenant?: { company_name?: string };
  seller_contact?: string;
  // Attachments
  attachments?: Array<{ url: string; name: string }>;
  // Delivery & shape config
  deliveryMethod?: string;
  special_shape_config?: Record<string, unknown>;
  // Cost & settlement fields
  related_receipt_amount?: number;
  settlement_amount?: number;
  estimated_cost?: number;
  replenish_cost?: number;
  craft_accident_cost?: number;
  total_estimated_cost?: number;
  estimated_gross_margin?: number;
  [key: string]: unknown;
}

// 最小明细高度、操作栏 peek 高度（ProductDetailTable 与 OrdersActions 共用）
export const MIN_GRID_HEIGHT = 200;
export const ACTIONS_PEEK_HEIGHT = 54;

// 操作记录最大高度（OrderDetailPage 使用）
export const MAX_LOG_HEIGHT = 300;

/**
 * 将后端返回的原始订单数据映射为 OrderData 类型。
 * 后端已改为 camelCase，此处做安全类型收敛。
 */
export const mapOrderData = (data: Record<string, unknown>): OrderData => {
  const str = (v: unknown): string => (typeof v === 'string' ? v : String(v ?? ''));
  const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);
  const arr = (v: unknown): Array<Record<string, unknown>> | undefined => (Array.isArray(v) ? v : undefined);
  const optStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

  return {
    id: str(data.id),
    orderNo: str(data.orderNo),
    status: str(data.status),
    partnerName: optStr(data.partnerName),
    partnerBrandName: optStr(data.partnerBrandName),
    contactPerson: optStr(data.contactPerson),
    contactPhone: optStr(data.contactPhone),
    deliveryDate: optStr(data.deliveryDate),
    orderType: optStr(data.orderType),
    priceExecStd: optStr(data.priceExecStd),
    taxRate: num(data.taxRate),
    minMeasureUnit: optStr(data.minMeasureUnit),
    standardPrice: num(data.standardPrice),
    dealAmount: num(data.dealAmount),
    customerDiscount: num(data.customerDiscount),
    voidDiscount: num(data.voidDiscount),
    deliveryDiscount: num(data.deliveryDiscount),
    pendingAmount: num(data.pendingAmount),
    receivedAmount: num(data.receivedAmount),
    receivedDeposit: num(data.receivedDeposit),
    deposit: num(data.deposit),
    progressPct: num(data.progressPct),
    items: arr(data.items),
    remark: optStr(data.remark),
    logs: arr(data.logs),
  };
};
