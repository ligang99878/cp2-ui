'use client';

/**
 * 作废弹框
 * 参考 PaymentInModal / RefundModal 的 AG Grid + Modal 模式
 * 支持两种模式：作废订单（整单）和 作废明细（明细行级）
 * 用户可编辑"作废部分成交金额"和"作废原因"，可删除不需要作废的行
 */

import { DeleteOutlined, CopyOutlined, CheckOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Spin, useSiteConfig, Modal, AgGridCrudPage } from '@pane/web-core';
import { ORDER_STATUS_OPTIONS } from '@pane-pane-order/shared';
import type { ColDef, ICellRendererParams, IHeaderParams } from '@pane/web-core';
import { InputNumber, Input, App, Tooltip, Select } from 'antd';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

import styles from './VoidConfirmModal.module.css';


import { designTokens } from '@pane/web-core';

// Order row type for modal props (broader than OrderRecord)
type OrderRow = { id?: string | number } & Record<string, unknown>;



/** subsystem_set_qty 的结构 */
interface SubsystemSetQty {
  SHIPPED?: number;
  RECEIVED?: number;
  COMPLETED?: number;
  [key: string]: number | undefined;
}

/** 明细行原始数据（API 返回） */
interface RawItemRecord {
  id: string | number;
  status: string;
  materialType?: string;
  materialName?: string;
  sizeSpec?: string;
  quantity?: number | null;
  quantityUnit?: string;
  dealAmount?: number | null;
  deliveryDate?: string | null;
  subsystem_set_qty?: SubsystemSetQty | null;
}

/** 订单原始数据（API 返回） */
interface RawOrderRecord {
  id: string | number;
  orderNo?: string;
  partnerName?: string;
  partnerBrandName?: string;
  status?: string;
  deliveryDate?: string | null;
  dealAmount?: number | null;
  receivedDeposit?: number | null;
  receivedAmount?: number | null;
  createdBy?: string;
  createdAt?: string | null;
  items?: RawItemRecord[];
}

const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

// ── 类型 ──────────────────────────────────────────────────────────

type VoidMode = 'order' | 'detail';

interface VoidConfirmModalProps {
  open: boolean;
  /** 选中的记录（订单视图行数据或明细视图行数据） */
  records: OrderRow[];
  /** 默认模式：订单视图默认 'order'，明细视图默认 'detail' */
  defaultMode: VoidMode;
  onClose: () => void;
  onSuccess: () => void;
}

/** 作废订单 - 行数据 */
interface VoidOrderRow {
  key: string;
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  status: string;
  statusLabel: string;
  deliveryDate: string;
  dealAmount: number | null;
  receivedDeposit: number | null;
  receivedProgress: number | null;
  createdBy: string;
  createdAt: string;
  /** 发生进度款（订单已发货的金额） */
  shippedAmount: number | null;
  /** 产生成本（被作废套已消耗的实际成本） */
  costIncurred: number | null;
  /** 作废部分成交金额（用户可编辑，默认=发生进度款） */
  voidDealAmount: number | null;
  /** 作废原因 */
  voidReason: string;
}

/** 作废明细 - 行数据 */
interface VoidDetailRow {
  key: string;
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  materialType: string;
  materialName: string;
  sizeSpec: string;
  quantity: number | null;
  quantityUnit: string;
  deliveryDate: string;
  dealAmount: number | null;
  /** 已发货数量（来自 subsystem_set_qty） */
  shippedQty: number | null;
  /** 发货金额（已发货数量对应的金额） */
  shippedAmount: number | null;
  /** 产生成本（被作废套已消耗的实际成本） */
  costIncurred: number | null;
  /** 作废数量（用户手动输入，整数，<= quantity） */
  voidQuantity: number | null;
  /** 作废部分成交金额（用户可编辑，默认=发货金额） */
  voidDealAmount: number | null;
  /** 作废原因 */
  voidReason: string;
  /** 关联的明细行 ID（提交时使用） */
  itemId: string;
  /** subsystem_set_qty 中数量 > 0 的状态选项（用于作废流向下拉） */
  subsystemOptions: { status: string; label: string; qty: number }[];
  /** 用户选择的作废流向（目标子系统状态） */
  voidTarget: string | null;
}

/** AG Grid context，用于在 cellRenderer 中回调父组件操作 */
interface GridContext {
  onFieldChange: (key: string, field: 'voidDealAmount' | 'voidReason' | 'voidQuantity' | 'voidTarget' | 'costIncurred', value: string | number | null) => void;
  onDelete: (key: string) => void;
  onCopy?: (key: string) => void;
}

// ── 唯一 key 生成 ──────────────────────────────────────────────────

let keySeq = 0;
function nextKey() {
  return `vc_${++keySeq}_${Date.now()}`;
}

// ── 发货金额计算 ──────────────────────────────────────────────────

/** 从 subsystem_set_qty JSON 计算已发货数量（SHIPPED + RECEIVED + COMPLETED） */
function getItemShippedQty(item: RawItemRecord): number {
  const ssq = item.subsystem_set_qty;
  if (!ssq) return 0;
  return (
    (Number(ssq.SHIPPED) || 0) +
    (Number(ssq.RECEIVED) || 0) +
    (Number(ssq.COMPLETED) || 0)
  );
}

/** 计算明细行发货金额: (shippedQty / quantity) * dealAmount */
function calcItemShippedAmount(
  shippedQty: number,
  quantity: number | null,
  dealAmount: number | null,
): number | null {
  if (!quantity || Number(quantity) <= 0 || dealAmount == null) return null;
  return Math.round((shippedQty / Number(quantity)) * Number(dealAmount) * 100) / 100;
}

/** 计算订单级发生进度款: 汇总所有非作废明细行的发货金额 */
function calcOrderShippedAmount(items: RawItemRecord[]): number | null {
  let total = 0;
  let hasValue = false;
  for (const item of items) {
    if (item.status === 'VOIDED') continue;
    const sq = getItemShippedQty(item);
    const sa = calcItemShippedAmount(sq, item.quantity ?? null, item.dealAmount ?? null);
    if (sa != null) {
      total += sa;
      hasValue = true;
    }
  }
  return hasValue ? Math.round(total * 100) / 100 : null;
}

// ── 构建行数据 ────────────────────────────────────────────────────

function buildOrderRowsFromOrders(
  orders: RawOrderRecord[],
  filterOrderIds?: Set<string>,
): VoidOrderRow[] {
  return orders
    .filter((order) => !filterOrderIds || filterOrderIds.has(String(order.id)))
    .map((order) => {
      const items = order.items || [];
      const shippedAmount = calcOrderShippedAmount(items);
      return {
        key: nextKey(),
        orderId: String(order.id),
        orderNo: order.orderNo || '',
        partnerName: order.partnerName || '',
        brandName: order.partnerBrandName || '',
        status: order.status || '',
        statusLabel: STATUS_LABEL_MAP.get(order.status || '') || order.status || '',
        deliveryDate: order.deliveryDate ? String(order.deliveryDate).slice(0, 10) : '',
        dealAmount: order.dealAmount ?? null,
        receivedDeposit: order.receivedDeposit ?? null,
        receivedProgress: order.receivedAmount ?? null,
        createdBy: order.createdBy || '',
        createdAt: order.createdAt ? String(order.createdAt).slice(0, 10) : '',
        shippedAmount,
        costIncurred: null,
        voidDealAmount: shippedAmount, // 默认值 = 发生进度款
        voidReason: '',
      };
    });
}

function buildDetailRowsFromOrders(
  orders: RawOrderRecord[],
  filterItemIds?: Set<string>,
): VoidDetailRow[] {
  const rows: VoidDetailRow[] = [];
  for (const order of orders) {
    const items = order.items || [];
    const orderId = String(order.id);
    const orderNo = order.orderNo || '';
    const partnerName = order.partnerName || '';
    const brandName = order.partnerBrandName || '';

    for (const item of items) {
      // 跳过已作废的明细行
      if (item.status === 'VOIDED') continue;
      // 如果有筛选条件，只保留选中的明细行
      if (filterItemIds && !filterItemIds.has(String(item.id))) continue;

      const shippedQty = getItemShippedQty(item);
      const shippedAmount = calcItemShippedAmount(shippedQty, item.quantity ?? null, item.dealAmount ?? null);

      // 提取 subsystem_set_qty 中数量 > 0 的状态作为"作废流向"选项
      const subsystemOptions: { status: string; label: string; qty: number }[] = [];
      const ssq = item.subsystem_set_qty;
      if (ssq) {
        for (const [status, qty] of Object.entries(ssq)) {
          if (Number(qty) > 0) {
            subsystemOptions.push({
              status,
              label: STATUS_LABEL_MAP.get(status) || status,
              qty: Number(qty),
            });
          }
        }
      }

      rows.push({
        key: nextKey(),
        orderId,
        orderNo,
        partnerName,
        brandName,
        materialType: item.materialType || '',
        materialName: item.materialName || '',
        sizeSpec: item.sizeSpec || '',
        quantity: item.quantity ?? null,
        quantityUnit: item.quantityUnit || '',
        deliveryDate: item.deliveryDate
          ? String(item.deliveryDate).slice(0, 10)
          : order.deliveryDate
            ? String(order.deliveryDate).slice(0, 10)
            : '',
        dealAmount: item.dealAmount ?? null,
        shippedQty: shippedQty || null,
        shippedAmount,
        costIncurred: null,
        voidQuantity: item.quantity != null ? Math.floor(Number(item.quantity)) : null,
        voidDealAmount: shippedAmount, // 默认值 = 发货金额
        voidReason: '',
        itemId: String(item.id),
        subsystemOptions,
        voidTarget: subsystemOptions.length === 1 ? subsystemOptions[0]!.status : null,
      });
    }
  }
  return rows;
}

// ── AG Grid 自定义列头组件 ────────────────────────────────────────

/** 带 Tooltip 提示的列头 */
const TooltipHeader = (params: IHeaderParams & { tooltipText?: string; required?: boolean }) => (
  <span className={styles.inlineFlex}>
    {params.required && <span className={styles.support_error}>*</span>}
    {params.displayName}
    {params.tooltipText && (
      <Tooltip title={params.tooltipText}>
        <QuestionCircleOutlined className={styles.colored} />
      </Tooltip>
    )}
  </span>
);

/** 带必填星号的列头 */
const RequiredHeader = (params: IHeaderParams) => (
  <span className={styles.inlineFlex}>
    <span className={styles.support_error}>*</span>
    {params.displayName}
  </span>
);

// ── AG Grid cellRenderer 组件 ─────────────────────────────────────

/** 货币金额只读展示 */
const CurrencyCell = (params: ICellRendererParams) => {
  const val = params.value;
  if (val == null) return <span className={styles.text_disabled}>-</span>;
  return (
    <span className={styles.fontVariantNumeric}>
      ¥{Number(val).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </span>
  );
};

/** 产生成本（可编辑，选填） */
const CostIncurredCell = (params: ICellRendererParams) => {
  const data = params.data as VoidOrderRow | VoidDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <InputNumber
      size="small"
      value={data.costIncurred}
      min={0}
      precision={2}
      placeholder="选填"
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'costIncurred', v)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 作废部分成交金额（可编辑，必填） */
const VoidDealAmountCell = (params: ICellRendererParams) => {
  const data = params.data as VoidOrderRow | VoidDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <InputNumber
      size="small"
      value={data.voidDealAmount}
      min={0}
      precision={2}
      placeholder="必填"
      status={data.voidDealAmount == null ? 'error' : undefined}
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'voidDealAmount', v)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 作废数量（可编辑，必填，整数，max 取决于作废流向选择） */
const VoidQuantityCell = (params: ICellRendererParams<VoidDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  // 未选择子系统或全部在订单管 → max = 明细行数量；选了子系统 → max = 该阶段套数
  const maxQty = (() => {
    if (data.voidTarget && data.subsystemOptions.length > 0) {
      const target = data.subsystemOptions.find((o) => o.status === data.voidTarget);
      if (target) return target.qty;
    }
    return data.quantity != null ? Math.floor(Number(data.quantity)) : undefined;
  })();
  return (
    <InputNumber
      size="small"
      value={data.voidQuantity}
      min={0}
      max={maxQty}
      precision={0}
      placeholder="必填"
      status={data.voidQuantity == null ? 'error' : undefined}
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'voidQuantity', v)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 作废原因（可编辑） */
const VoidReasonCell = (params: ICellRendererParams) => {
  const data = params.data as VoidOrderRow | VoidDetailRow | undefined;
  const ctx = params.context as GridContext;
  const [localValue, setLocalValue] = useState(data?.voidReason ?? '');
  const composingRef = useRef(false);

  // 外部数据变更时同步本地值（非 IME 组合期间）
  useEffect(() => {
    if (!composingRef.current) {
      setLocalValue(data?.voidReason ?? '');
    }
  }, [data?.voidReason]);

  if (!data) return null;
  return (
    <Input
      size="small"
      className={styles.w100}
      placeholder="请输入"
      value={localValue}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false;
        const val = (e.target as HTMLInputElement).value;
        setLocalValue(val);
        ctx.onFieldChange(data.key, 'voidReason', val);
      }}
      onChange={(e) => {
        setLocalValue(e.target.value);
        if (!composingRef.current) {
          ctx.onFieldChange(data.key, 'voidReason', e.target.value);
        }
      }}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 删除操作 */
const DeleteCell = (params: ICellRendererParams) => {
  const data = params.data as VoidOrderRow | VoidDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <a
      className={styles.colored2}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onDelete(data.key);
      }}
    >
      <DeleteOutlined />
    </a>
  );
};

/** 作废流向（下拉单选，选项来自 subsystem_set_qty 中 qty > 0 的状态） */
const VoidTargetCell = (params: ICellRendererParams<VoidDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  const options = data.subsystemOptions || [];
  // 没有子系统数据 → 所有套都还在订单管，不可选
  if (options.length === 0) {
    const qty = data.quantity != null ? Math.floor(Number(data.quantity)) : 0;
    return <span className={styles.text_helper}>未生产({qty})</span>;
  }
  return (
    <Select
      size="small"
      value={data.voidTarget}
      placeholder="请选择"
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'voidTarget', v)}
      onClick={(e) => e.stopPropagation()}
      options={options.map((opt) => ({
        value: opt.status,
        label: `${opt.label}(${opt.qty})`,
      }))}
    />
  );
};

/** 明细行操作：复制 + 删除 */
const DetailActionCell = (params: ICellRendererParams<VoidDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <span className={styles.inlineFlex2}>
      <a
        className={styles.colored3}
        onClick={(e) => {
          e.stopPropagation();
          ctx.onCopy?.(data.key);
        }}
      >
        <CopyOutlined />
      </a>
      <a
        className={styles.colored2}
        onClick={(e) => {
          e.stopPropagation();
          ctx.onDelete(data.key);
        }}
      >
        <DeleteOutlined />
      </a>
    </span>
  );
};

// ── 列定义 ────────────────────────────────────────────────────────

const defaultColDef: ColDef = {
  resizable: true,
  suppressMovable: true,
  sortable: false,
  filter: false,
};

function getOrderColumns(): ColDef<VoidOrderRow>[] {
  return [
    {
      headerName: '序号',
      width: 60,
      valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
      pinned: 'left',
    },
    { headerName: '订单编号', field: 'orderNo', width: 150, pinned: 'left' },
    { headerName: '合作伙伴', field: 'partnerName', width: 120 },
    { headerName: '品牌', field: 'brandName', width: 100 },
    { headerName: '状态', field: 'statusLabel', width: 100 },
    { headerName: '交期', field: 'deliveryDate', width: 100 },
    {
      headerName: '成交金额',
      field: 'dealAmount',
      width: 110,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '已收定金',
      field: 'receivedDeposit',
      width: 100,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '已收进度款',
      field: 'receivedProgress',
      width: 110,
      cellRenderer: CurrencyCell,
    },
    { headerName: '创建人', field: 'createdBy', width: 90 },
    { headerName: '创建时间', field: 'createdAt', width: 100 },
    {
      headerName: '发生进度款',
      field: 'shippedAmount',
      width: 110,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '这个订单已发货的金额' },
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '产生成本',
      field: 'costIncurred',
      width: 120,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '被作废部分已消耗的实际成本，不填则按0计算' },
      cellRenderer: CostIncurredCell,
    },
    {
      headerName: '作废部分成交金额',
      field: 'voidDealAmount',
      width: 150,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '作废这个订单，但是还要收多少钱', required: true },
      cellRenderer: VoidDealAmountCell,
    },
    {
      headerName: '作废原因',
      field: 'voidReason',
      minWidth: 150,
      flex: 1,
      cellRenderer: VoidReasonCell,
    },
    {
      headerName: '操作',
      width: 60,
      pinned: 'right',
      cellRenderer: DeleteCell,
    },
  ];
}

function getDetailColumns(): ColDef<VoidDetailRow>[] {
  return [
    {
      headerName: '序号',
      width: 60,
      valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
      pinned: 'left',
    },
    { headerName: '订单编号', field: 'orderNo', width: 150, pinned: 'left' },
    { headerName: '合作伙伴', field: 'partnerName', width: 120 },
    { headerName: '品牌', field: 'brandName', width: 100 },
    { headerName: '物料分类', field: 'materialType', width: 100 },
    { headerName: '物料名称', field: 'materialName', width: 140 },
    { headerName: '尺寸', field: 'sizeSpec', width: 100 },
    {
      headerName: '数量',
      field: 'quantity',
      width: 100,
      valueFormatter: (params) => {
        const data = params.data;
        if (!data || data.quantity == null) return '-';
        const unit = data.quantityUnit ? ` ${data.quantityUnit}` : '';
        return `${Number(data.quantity).toLocaleString('zh-CN')}${unit}`;
      },
    },
    { headerName: '交期', field: 'deliveryDate', width: 100 },
    {
      headerName: '成交金额',
      field: 'dealAmount',
      width: 110,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '已发货',
      field: 'shippedQty',
      width: 80,
      valueFormatter: (params) => {
        const data = params.data;
        if (!data || data.shippedQty == null) return '-';
        const unit = data.quantityUnit ? ` ${data.quantityUnit}` : '';
        return `${Number(data.shippedQty).toLocaleString('zh-CN')}${unit}`;
      },
    },
    {
      headerName: '发货金额',
      field: 'shippedAmount',
      width: 100,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '已发货数量对应的金额' },
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '作废流向',
      field: 'voidTarget',
      width: 150,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '作废后消息发往哪个子系统，括号内为该阶段的套数' },
      cellRenderer: VoidTargetCell,
    },
    {
      headerName: '作废数量',
      field: 'voidQuantity',
      width: 110,
      headerComponent: RequiredHeader,
      cellRenderer: VoidQuantityCell,
    },
    {
      headerName: '产生成本',
      field: 'costIncurred',
      width: 120,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '被作废部分已消耗的实际成本，不填则按0计算' },
      cellRenderer: CostIncurredCell,
    },
    {
      headerName: '作废部分成交金额',
      field: 'voidDealAmount',
      width: 150,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '作废这些数量的成品，但是还要收多少钱', required: true },
      cellRenderer: VoidDealAmountCell,
    },
    {
      headerName: '作废原因',
      field: 'voidReason',
      minWidth: 150,
      flex: 1,
      cellRenderer: VoidReasonCell,
    },
    {
      headerName: '操作',
      width: 80,
      pinned: 'right',
      cellRenderer: DetailActionCell,
    },
  ];
}

// ── 主组件 ────────────────────────────────────────────────────────

 
export default function VoidConfirmModal({
  open,
  records,
  defaultMode,
  onClose,
  onSuccess,
}: VoidConfirmModalProps) {
  const { apiClient } = useSiteConfig();
  const { message: msg, modal } = App.useApp();

  const [mode, setMode] = useState<VoidMode>(defaultMode);
  const [orderRows, setOrderRows] = useState<VoidOrderRow[]>([]);
  const [detailRows, setDetailRows] = useState<VoidDetailRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ── 统一获取数据并构建行 ────────────────────────────────────────

  const fetchAndBuildData = useCallback(async () => {
    if (!records.length) return;
    setLoading(true);
    try {
      const isDetailOrigin = defaultMode === 'detail';

      // 提取唯一订单 ID 和选中的明细 ID
      const orderIdSet = new Set<string>();
      const selectedItemIds = new Set<string>();

      for (const r of records) {
        if (isDetailOrigin && r.orderId) {
          // 明细视图：records 有 order_id（订单ID）和 id（明细行ID）
          orderIdSet.add(String(r.orderId));
          selectedItemIds.add(String(r.id));
        } else {
          // 订单视图：records 的 id 就是订单ID
          orderIdSet.add(String(r.id));
        }
      }

      // 获取完整订单详情（含 items）
      const results = await Promise.allSettled(
        [...orderIdSet].map((id) => apiClient.get(`/sales-orders/${id}`)),
      );

      const fetchedOrders: RawOrderRecord[] = [];
      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value?.data) {
          fetchedOrders.push(result.value.data as RawOrderRecord);
        }
      });

      if (isDetailOrigin) {
        // 明细视图打开：
        // - 作废订单模式：展示明细所在的订单
        const orderIdsWithSelectedItems = new Set<string>();
        for (const order of fetchedOrders) {
          const items = order.items || [];
          for (const item of items) {
            if (selectedItemIds.has(String(item.id))) {
              orderIdsWithSelectedItems.add(String(order.id));
              break;
            }
          }
        }
        setOrderRows(buildOrderRowsFromOrders(fetchedOrders, orderIdsWithSelectedItems));
        // - 作废明细模式：只展示选中的明细行
        setDetailRows(buildDetailRowsFromOrders(fetchedOrders, selectedItemIds));
      } else {
        // 订单视图打开：
        // - 作废订单模式：展示选中的订单
        setOrderRows(buildOrderRowsFromOrders(fetchedOrders));
        // - 作废明细模式：展示订单下所有明细行
        setDetailRows(buildDetailRowsFromOrders(fetchedOrders));
      }
    } catch {
      msg.error('获取订单详情失败');
    } finally {
      setLoading(false);
    }
  }, [records, defaultMode, apiClient, msg]);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setOrderRows([]);
      setDetailRows([]);
    }
    setMode(defaultMode);
  }

  useEffect(() => {
    if (!open) return;
    void (async () => {
      await Promise.resolve();
      fetchAndBuildData();
    })();
  }, [open, fetchAndBuildData]);

  // ── 字段编辑回调 ──────────────────────────────────────────────────

  const handleOrderFieldChange = useCallback(
    (key: string, field: 'voidDealAmount' | 'voidReason' | 'voidQuantity' | 'voidTarget' | 'costIncurred', value: string | number | null) => {
      setOrderRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  const handleDetailFieldChange = useCallback(
    (key: string, field: 'voidDealAmount' | 'voidReason' | 'voidQuantity' | 'voidTarget' | 'costIncurred', value: string | number | null) => {
      setDetailRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  // ── 删除行 ────────────────────────────────────────────────────────

  const handleOrderDelete = useCallback((key: string) => {
    setOrderRows((prev) => prev.filter((row) => row.key !== key));
  }, []);

  const handleDetailDelete = useCallback((key: string) => {
    setDetailRows((prev) => prev.filter((row) => row.key !== key));
  }, []);

  /** 复制明细行（插入到原行下方，清空可编辑字段） */
  const handleDetailCopy = useCallback((key: string) => {
    setDetailRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key);
      if (idx < 0) return prev;
      const source = prev[idx]!;
      const copy: VoidDetailRow = {
        ...source,
        key: nextKey(),
        voidQuantity: null,
        voidDealAmount: null,
        costIncurred: null,
        voidReason: '',
        voidTarget: source!.subsystemOptions.length === 1 ? source!.subsystemOptions![0]!.status : null,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  }, []);

  // ── AG Grid context ──────────────────────────────────────────────

  const orderGridContext: GridContext = useMemo(
    () => ({
      onFieldChange: handleOrderFieldChange,
      onDelete: handleOrderDelete,
    }),
    [handleOrderFieldChange, handleOrderDelete],
  );

  const detailGridContext: GridContext = useMemo(
    () => ({
      onFieldChange: handleDetailFieldChange,
      onDelete: handleDetailDelete,
      onCopy: handleDetailCopy,
    }),
    [handleDetailFieldChange, handleDetailDelete, handleDetailCopy],
  );

  // ── 列定义 ────────────────────────────────────────────────────────

  const orderColumnDefs = useMemo(() => getOrderColumns(), []);
  const detailColumnDefs = useMemo(() => getDetailColumns(), []);

  // ── 提交（含二次确认） ────────────────────────────────────────────

  const doSubmit = useCallback(async () => {
    if (mode === 'order') {
      if (orderRows.length === 0) {
        msg.warning('没有需要作废的订单');
        return;
      }
      setSubmitting(true);
      try {
        const results = await Promise.allSettled(
          orderRows.map((row) =>
            apiClient.post(`/sales-orders/${row.orderId}/cancel`, {
              void_deal_amount: row.voidDealAmount ?? 0,
              cost_incurred: row.costIncurred ?? undefined,
              remark: row.voidReason || undefined,
            }),
          ),
        );
        const success = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - success;
        if (failed === 0) {
          msg.success(`作废成功，共 ${success} 个订单`);
        } else {
          msg.warning(`成功 ${success} 个，失败 ${failed} 个`);
        }
        onClose();
        onSuccess();
      } catch {
        msg.error('作废失败');
      } finally {
        setSubmitting(false);
      }
    } else {
      // 作废明细
      if (detailRows.length === 0) {
        msg.warning('没有需要作废的明细行');
        return;
      }
      setSubmitting(true);
      try {
        // 按订单分组
        const grouped = new Map<string, VoidDetailRow[]>();
        for (const row of detailRows) {
          const list = grouped.get(row.orderId) || [];
          list.push(row);
          grouped.set(row.orderId, list);
        }

        const results = await Promise.allSettled(
          [...grouped.entries()].map(([orderId, rows]) =>
            apiClient.post(`/sales-orders/${orderId}/items/cancel`, {
              operations: rows.map((r) => ({
                item_id: r.itemId,
                void_quantity: r.voidQuantity ?? 0,
                void_deal_amount: r.voidDealAmount ?? 0,
                void_target: r.voidTarget || 'PREPARING',
                cost_incurred: r.costIncurred ?? undefined,
                remark: r.voidReason || undefined,
              })),
              remark: rows
                .filter((r) => r.voidReason)
                .map((r) => `${r.materialName}: ${r.voidReason}`)
                .join('；') || undefined,
            }),
          ),
        );

        const success = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - success;
        if (failed === 0) {
          msg.success(`作废成功，共 ${detailRows.length} 个明细行`);
        } else {
          msg.warning(`成功 ${success} 个订单，失败 ${failed} 个`);
        }
        onClose();
        onSuccess();
      } catch {
        msg.error('作废失败');
      } finally {
        setSubmitting(false);
      }
    }
  }, [mode, orderRows, detailRows, apiClient, msg, onClose, onSuccess]);

  const handleSubmit = useCallback(() => {
    const count = mode === 'order' ? orderRows.length : detailRows.length;
    if (count === 0) {
      msg.warning(mode === 'order' ? '没有需要作废的订单' : '没有需要作废的明细行');
      return;
    }
    // 必填校验
    if (mode === 'order') {
      const missing = orderRows.filter((r) => r.voidDealAmount == null);
      if (missing.length > 0) {
        msg.warning(`有 ${missing.length} 行的「作废部分成交金额」未填写`);
        return;
      }
    } else {
      const missingQty = detailRows.filter((r) => r.voidQuantity == null);
      const missingAmt = detailRows.filter((r) => r.voidDealAmount == null);
      if (missingQty.length > 0 || missingAmt.length > 0) {
        const msgs: string[] = [];
        if (missingQty.length > 0) msgs.push(`${missingQty.length} 行的「作废数量」`);
        if (missingAmt.length > 0) msgs.push(`${missingAmt.length} 行的「作废部分成交金额」`);
        msg.warning(`有 ${msgs.join('、')} 未填写`);
        return;
      }
    }
    modal.confirm({
      title: '确认作废',
      content:
        mode === 'order'
          ? `确定要作废 ${count} 个订单吗？此操作不可撤销。`
          : `确定要作废 ${count} 个明细行吗？此操作不可撤销。`,
      okText: '确认',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: doSubmit,
    });
  }, [mode, orderRows, detailRows, msg, modal, doSubmit]);

  // ── 当前数据行数 ──────────────────────────────────────────────────

  const currentRowCount = mode === 'order' ? orderRows.length : detailRows.length;

  return (
    <Modal
      title="作废"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={submitting}
      width={1500}
      okText={`确认作废 (${currentRowCount})`}
      cancelText="取消"
      okButtonProps={{ danger: true, disabled: currentRowCount === 0 }}
      destroyOnHidden
    >
      {/* 模式选择：带勾选图标的 Tab 样式 */}
      <div className={styles.flexRow}>
        {([
          { label: '作废订单', value: 'order' as VoidMode },
          { label: '作废明细', value: 'detail' as VoidMode },
        ]).map((opt) => {
          const isActive = mode === opt.value;
          return (
            <div
              key={opt.value}
              onClick={() => setMode(opt.value)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: designTokens.spacing025,
                padding: '8px 20px',
                cursor: 'pointer',
                borderBottom: isActive ? '2px solid designTokens.blue60' : '2px solid transparent',
                color: isActive ? designTokens.blue60 : 'rgba(0,0,0,0.65)',
                fontWeight: isActive ? 500 : 400,
                transition: 'all 0.2s',
                marginBottom: -1,
                userSelect: 'none',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 16,
                  height: 16,
                  borderRadius: designTokens.radiusSm,
                  border: isActive ? '1px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
                  backgroundColor: isActive ? designTokens.blue60 : designTokens.background,
                  transition: 'all 0.2s',
                  fontSize: 10,
                  color: 'var(--background)',
                }}
              >
                {isActive && <CheckOutlined />}
              </span>
              {opt.label}
            </div>
          );
        })}
      </div>

      {/* 表格内容 */}
      {loading ? (
        <div className={styles.padded}>
          <Spin description="加载中..." />
        </div>
      ) : mode === 'order' ? (
        orderRows.length === 0 ? (
          <div className={styles.padded2}>
            没有需要作废的订单
          </div>
        ) : (
          <div className={styles.styled}>
            <AgGridCrudPage<VoidOrderRow>
              rowData={orderRows}
              columnDefs={orderColumnDefs}
              defaultColDef={defaultColDef}
              context={orderGridContext}
              getRowId={(params) => params.data?.key ?? ''}
              headerHeight={36}
              rowHeight={40}
              suppressCellFocus
              enableCellTextSelection
              ensureDomOrder
              animateRows={false}
              showToolbar={false}
              enableRowSelection={false}
            />
          </div>
        )
      ) : detailRows.length === 0 ? (
        <div className={styles.padded2}>
          没有需要作废的明细行
        </div>
      ) : (
        <div className={styles.styled}>
          <AgGridCrudPage<VoidDetailRow>
            rowData={detailRows}
            columnDefs={detailColumnDefs}
            defaultColDef={defaultColDef}
            context={detailGridContext}
            getRowId={(params) => params.data?.key ?? ''}
            headerHeight={36}
            rowHeight={40}
            suppressCellFocus
            enableCellTextSelection
            ensureDomOrder
            animateRows={false}
            showToolbar={false}
            enableRowSelection={false}
          />
        </div>
      )}
    </Modal>
  );
}
