import { defineEntity, type EntityMeta } from '@pane/shared';

// ── 订单状态选项 ──────────────────────────────────────────────────

export const ORDER_STATUS_OPTIONS = [
  { label: '草稿', value: 'DRAFT' },
  { label: '驳回', value: 'REJECTED' },
  { label: '待审批', value: 'PENDING' },
  { label: '待确认生产', value: 'PRODUCTION_CONFIRM' },
  { label: '准备生产', value: 'PREPARING' },
  { label: '生产中', value: 'PRODUCING' },
  { label: '生产完成', value: 'PRODUCED' },
  { label: '成品入库', value: 'WAREHOUSED' },
  { label: '待分拣', value: 'PENDING_SORT' },
  { label: '待发货', value: 'PENDING_SHIP' },
  { label: '已发货', value: 'SHIPPED' },
  { label: '已收货', value: 'RECEIVED' },
  { label: '完成', value: 'COMPLETED' },
  { label: '已归档', value: 'ARCHIVED' },
  { label: '已作废', value: 'VOIDED' },
  { label: '已删除', value: 'DELETED' },
] as const;

export const ORDER_STATUS_COLOR_MAP: Record<string, string> = {
  DRAFT: 'default',
  REJECTED: 'error',
  PENDING: 'warning',
  PRODUCTION_CONFIRM: 'volcano',
  PREPARING: 'cyan',
  PRODUCING: 'processing',
  PRODUCED: 'geekblue',
  WAREHOUSED: 'purple',
  PENDING_SORT: 'orange',
  PENDING_SHIP: 'lime',
  SHIPPED: 'green',
  RECEIVED: 'green',
  COMPLETED: 'success',
  ARCHIVED: 'default',
  VOIDED: 'default',
  DELETED: 'default',
};

// ── 结算状态选项 ──────────────────────────────────────────────────

export const SETTLEMENT_STATUS_OPTIONS = [
  { value: 'EXEMPT', label: '免结算' },
  { value: 'UNSETTLED', label: '未结清' },
  { value: 'SETTLED', label: '已结清' },
];

// ── 套级下推按钮文案 ──────────────────────────────────────────────

export const ITEM_PUSH_LABELS: Record<string, string> = {
  PREPARING: '开始生产',
  PRODUCING: '生产完成',
  PRODUCED: '确认入库',
  WAREHOUSED: '待分拣',
  PENDING_SORT: '待发货',
  PENDING_SHIP: '确认发货',
  SHIPPED: '确认收货',
  RECEIVED: '确认完成',
};

// ── 套级回退按钮文案 ──────────────────────────────────────────────

export const ITEM_ROLLBACK_LABELS: Record<string, string> = {
  PREPARING: '退回待确认生产',
  PRODUCING: '退回准备生产',
  PRODUCED: '退回生产中',
  WAREHOUSED: '退回生产完成',
  PENDING_SORT: '退回成品入库',
  PENDING_SHIP: '退回待分拣',
  SHIPPED: '退回待发货',
  RECEIVED: '退回已发货',
  COMPLETED: '退回已收货',
};

// ── 入账方式选项 ──────────────────────────────────────────────────

/** 入账方式选项 */
export const PAYMENT_METHOD_OPTIONS = [
  { value: 'SAVINGS', label: '储蓄金' },
  { value: 'CREDIT', label: '信用金' },
  { value: 'OFFLINE', label: '其他' },
  { value: 'DEPOSIT_OFFSET', label: '定金冲抵' },
];

// ── 退款方式选项 ──────────────────────────────────────────────────

/** 退款方式选项 */
export const REFUND_METHOD_OPTIONS = [
  { value: 'SAVINGS', label: '退回储蓄金' },
  { value: 'CREDIT', label: '退回信用金' },
  { value: 'OFFLINE', label: '其他' },
];

// ── 订单元数据定义 ────────────────────────────────────────────────

export const SALES_ORDER_META: EntityMeta = defineEntity({
  name: 'salesOrder',
  namePlural: 'salesOrders',
  label: '销售订单',
  labelPlural: '销售订单',
  apiEndpoint: '/api/sales-orders',
  queryKey: 'salesOrders',
  prismaModel: 'salesOrder',
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索订单编号、合作伙伴…',
  permissions: {
    create: 'pane-order:sales-order:create',
    read: 'pane-order:sales-order:read',
    update: 'pane-order:sales-order:update',
    delete: 'pane-order:sales-order:delete',
  },
  features: {
    detail: false,
    create: false,
    edit: false,
    delete: true,
    batchDelete: true,
  },
  fields: [
    // ── A组: 左侧固定列 ──────────────────────────────────────────
    {
      name: 'orderNo',
      type: 'string',
      label: '订单编号',
      list: { show: true, pinned: 'left', width: 160, sortable: true },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'partnerName',
      type: 'string',
      label: '合作伙伴',
      list: { show: true, pinned: 'left', width: 140, sortable: true },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'status',
      type: 'enum',
      label: '状态',
      inputType: 'select',
      list: {
        show: true,
        pinned: 'left',
        width: 110,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [...ORDER_STATUS_OPTIONS],
      },
      search: { searchable: true, filterStrategy: 'in' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'settlementStatus',
      type: 'enum',
      label: '结算状态',
      inputType: 'select',
      list: {
        show: true,
        pinned: 'left',
        width: 55,
        filterable: true,
        filterType: 'enum',
        filterOptions: [...SETTLEMENT_STATUS_OPTIONS],
      },
      search: { filterStrategy: 'in' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── B组: 基础信息 ────────────────────────────────────────────
    {
      name: 'contactPerson',
      type: 'string',
      label: '联系人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'contactPhone',
      type: 'string',
      label: '联系电话',
      list: { show: true, minWidth: 80, maxWidth: 130 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'deliveryDate',
      type: 'date',
      label: '交期',
      list: { show: true, minWidth: 80, maxWidth: 110, sortable: true },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'orderType',
      type: 'enum',
      label: '订单类型',
      list: { show: true, minWidth: 50, maxWidth: 100, filterType: 'enum' },
      search: { filterStrategy: 'in' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'priceExecStd',
      type: 'enum',
      label: '价格标准',
      list: {
        show: true,
        minWidth: 50,
        maxWidth: 100,
        filterType: 'enum',
        filterOptions: [
          { value: 'TAX_INCLUDED', label: '含税' },
          { value: 'TAX_EXCLUDED', label: '不含税' },
        ],
      },
      search: { filterStrategy: 'in' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'taxRate',
      type: 'number',
      label: '税率',
      list: { show: true, minWidth: 40, maxWidth: 80 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'minMeasureUnit',
      type: 'number',
      label: '最小计价计量',
      list: { show: true, minWidth: 40 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── C组: 数量（含"合上"字段） ────────────────────────────────
    {
      name: 'quantity',
      type: 'number',
      label: '数量',
      list: { show: true, minWidth: 50, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'quantityUnit',
      type: 'string',
      label: '数量单位',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'measure',
      type: 'number',
      label: '计量',
      list: { show: true, minWidth: 50, maxWidth: 110, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'measureUnit',
      type: 'string',
      label: '计量单位',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'weight',
      type: 'number',
      label: '重量',
      list: { show: true, minWidth: 50, maxWidth: 110, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'weightUnit',
      type: 'string',
      label: '重量单位',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'replenishCount',
      type: 'number',
      label: '补料次数',
      list: { show: true, minWidth: 40, maxWidth: 80 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── D组: 价格 ────────────────────────────────────────────────
    {
      name: 'standardPrice',
      type: 'number',
      label: '标准售价',
      list: { show: true, minWidth: 60, maxWidth: 120, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'customerDiscount',
      type: 'number',
      label: '客户优惠',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'deliveryDiscount',
      type: 'number',
      label: '交期折减',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'voidDiscount',
      type: 'number',
      label: '作废减免',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'dealAmount',
      type: 'number',
      label: '成交金额',
      list: { show: true, minWidth: 60, maxWidth: 120, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'deposit',
      type: 'number',
      label: '定金',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── E组: 结算 ────────────────────────────────────────────────
    {
      name: 'relatedReceiptAmount',
      type: 'number',
      label: '关联其他收款单',
      list: { show: true, minWidth: 60, maxWidth: 140 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'settlementAmount',
      type: 'number',
      label: '结算金额',
      list: { show: true, minWidth: 60, maxWidth: 120, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── F组: 成本与利润 ──────────────────────────────────────────
    {
      name: 'estimatedCost',
      type: 'number',
      label: '预估成本',
      list: { show: true, minWidth: 60, maxWidth: 110 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'replenishCost',
      type: 'number',
      label: '补料/意外成本',
      list: { show: true, minWidth: 50, maxWidth: 120 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'craftAccidentCost',
      type: 'number',
      label: '工艺意外成本',
      list: { show: false, minWidth: 60, maxWidth: 120 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'totalEstimatedCost',
      type: 'number',
      label: '预估总成本',
      list: { show: true, minWidth: 60, maxWidth: 120 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'estimatedGrossMargin',
      type: 'number',
      label: '预估毛利率',
      list: { show: true, minWidth: 50, maxWidth: 110 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── G组: 付款 ────────────────────────────────────────────────
    {
      name: 'receivedDeposit',
      type: 'number',
      label: '已收定金',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'receivedAmount',
      type: 'number',
      label: '已收进度款',
      list: { show: true, minWidth: 50, maxWidth: 100 },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'pendingAmount',
      type: 'number',
      label: '待收',
      list: { show: true, minWidth: 50, maxWidth: 100, sortable: true },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── H组: 附件与备注 ──────────────────────────────────────────
    {
      name: 'attachments',
      type: 'string',
      label: '附件',
      list: { show: true, minWidth: 40, maxWidth: 70 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'remark',
      type: 'string',
      label: '备注',
      list: { show: true, minWidth: 50, maxWidth: 200 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── I组: 操作审计 ────────────────────────────────────────────
    {
      name: 'createdBy',
      type: 'string',
      label: '创建人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, minWidth: 80, maxWidth: 160, sortable: true },
      search: { searchable: true, filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'partnerBrandName',
      type: 'string',
      label: '品牌',
      list: { show: true, minWidth: 60, maxWidth: 120 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'liaisonName',
      type: 'string',
      label: '对接人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'submittedBy',
      type: 'string',
      label: '提交人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'submittedAt',
      type: 'date',
      label: '提交时间',
      list: { show: true, minWidth: 80, maxWidth: 160 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'approvedBy',
      type: 'string',
      label: '审批人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'approvedAt',
      type: 'date',
      label: '审批时间',
      list: { show: true, minWidth: 80, maxWidth: 160 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'archivedBy',
      type: 'string',
      label: '归档人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'archivedAt',
      type: 'date',
      label: '归档时间',
      list: { show: true, minWidth: 80, maxWidth: 160 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'cancelledBy',
      type: 'string',
      label: '作废人',
      list: { show: true, minWidth: 50, maxWidth: 90 },
      search: { filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'cancelledAt',
      type: 'date',
      label: '作废时间',
      list: { show: true, minWidth: 80, maxWidth: 160 },
      form: { showInCreate: false, showInEdit: false },
    },

    // ── 隐藏字段 ─────────────────────────────────────────────────
    {
      name: 'id',
      type: 'string',
      label: 'ID',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'tenantId',
      type: 'string',
      label: '租户ID',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'partnerId',
      type: 'string',
      label: '业务伙伴ID',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'partnerBrandId',
      type: 'string',
      label: '品牌ID',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'progressPct',
      type: 'number',
      label: '进度',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
  ],
});
