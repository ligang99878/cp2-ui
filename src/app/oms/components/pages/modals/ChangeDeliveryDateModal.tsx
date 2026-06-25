'use client';

/**
 * 更改交期弹框
 * 参考 VoidConfirmModal 的 AG Grid + Modal 双模式模式
 * 支持两种模式：更改订单交期（整单）和 更改明细交期（明细行级）
 * 订单模式：更新订单级 delivery_date（不传 item_ids）
 * 明细模式：更新指定明细行的 delivery_date（传 item_ids）
 */

import { DeleteOutlined, CheckOutlined, CopyOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Space, Spin, useSiteConfig, Modal, AgGridCrudPage } from '@pane/web-core';
import { ORDER_STATUS_OPTIONS } from '@pane-pane-order/shared';
import type { ColDef, ICellRendererParams, IHeaderParams } from '@pane/web-core';
import { DatePicker, Input, InputNumber, App, Select, Tooltip } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

import styles from './ChangeDeliveryDateModal.module.css';
import { designTokens } from '@pane/web-core';


import type { OrderItemRecord } from '@/types/mdm-relations';

// Order row type for modal props
type OrderRow = { id?: string | number } & Record<string, unknown>;

const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

// ── 类型 ──────────────────────────────────────────────────────────

type DeliveryDateMode = 'order' | 'detail';

interface ChangeDeliveryDateModalProps {
  open: boolean;
  /** 选中的记录（订单视图行数据或明细视图行数据） */
  records: OrderRow[];
  /** 默认模式：订单视图默认 'order'，明细视图默认 'detail' */
  defaultMode: DeliveryDateMode;
  onClose: () => void;
  onSuccess: () => void;
}

/** 更改订单交期 - 行数据 */
interface DeliveryDateOrderRow {
  key: string;
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  status: string;
  statusLabel: string;
  currentDeliveryDate: string;
  /** 当前交期折减 */
  currentDeliveryDiscount: number | null;
  dealAmount: number | null;
  /** 新交期（用户可编辑，必填） */
  newDeliveryDate: string;
  /** 新交期折减（用户可编辑） */
  newDeliveryDiscount: number | null;
  /** 更改原因 */
  remark: string;
}

/** 更改明细交期 - 行数据 */
interface DeliveryDateDetailRow {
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
  currentDeliveryDate: string;
  /** 当前交期折减 */
  currentDeliveryDiscount: number | null;
  /** 订单成交金额（用于新交期折减的上限校验） */
  dealAmount: number | null;
  /** 更改交期数量（默认等于数量，用户可改，>0 且 ≤ 数量的正整数） */
  changeQuantity: number | null;
  /** 新交期（用户可编辑，必填） */
  newDeliveryDate: string;
  /** 新交期折减（用户可编辑） */
  newDeliveryDiscount: number | null;
  /** 更改原因 */
  remark: string;
  /** 关联的明细行 ID（提交时使用） */
  itemId: string;
  /** subsystem_set_qty 中数量 > 0 的状态选项（用于交期流向下拉） */
  subsystemOptions: { status: string; label: string; qty: number }[];
  /** 用户选择的交期流向（目标子系统状态） */
  changeTarget: string | null;
}

/** AG Grid context，用于在 cellRenderer 中回调父组件操作 */
interface GridContext {
  onFieldChange: (key: string, field: string, value: string | number | null) => void;
  onDelete: (key: string) => void;
  onCopy?: (row: DeliveryDateDetailRow) => void;
}

// ── 唯一 key 生成 ──────────────────────────────────────────────────

let keySeq = 0;
function nextKey() {
  return `cdd_${++keySeq}_${Date.now()}`;
}

// ── 构建行数据 ────────────────────────────────────────────────────

function buildOrderRows(
  orders: OrderRow[],
  filterOrderIds?: Set<string>,
): DeliveryDateOrderRow[] {
  return orders
    .filter((order) => !filterOrderIds || filterOrderIds.has(String(order.id)))
    .map((order) => {
      const orderNo = typeof order.orderNo === 'string' ? order.orderNo : '';
      const partnerName = typeof order.partnerName === 'string' ? order.partnerName : '';
      const brandName = typeof order.partnerBrandName === 'string' ? order.partnerBrandName : '';
      const status = typeof order.status === 'string' ? order.status : '';
      return {
        key: nextKey(),
        orderId: String(order.id),
        orderNo,
        partnerName,
        brandName,
        status,
        statusLabel: status ? (STATUS_LABEL_MAP.get(status) || status) : '',
        currentDeliveryDate: order.deliveryDate != null ? String(order.deliveryDate).slice(0, 10) : '',
        currentDeliveryDiscount: order.deliveryDiscount != null ? Number(order.deliveryDiscount) : null,
        dealAmount: order.dealAmount != null ? Number(order.dealAmount) : null,
        newDeliveryDate: '',
        newDeliveryDiscount: null,
        remark: '',
      };
    });
}

function buildDetailRows(
  orders: OrderRow[],
  filterItemIds?: Set<string>,
): DeliveryDateDetailRow[] {
  const rows: DeliveryDateDetailRow[] = [];
  for (const order of orders) {
    const items = (order.items ?? []) as OrderItemRecord[];
    const orderId = String(order.id);
    const orderNo = typeof order.orderNo === 'string' ? order.orderNo : '';
    const partnerName = typeof order.partnerName === 'string' ? order.partnerName : '';
    const brandName = typeof order.partnerBrandName === 'string' ? order.partnerBrandName : '';
    const orderDealAmount = order.dealAmount != null ? Number(order.dealAmount) : null;

    for (const item of items) {
      // 跳过已作废的明细行
      if (item.status === 'VOIDED') continue;
      // 如果有筛选条件，只保留选中的明细行
      if (filterItemIds && !filterItemIds.has(String(item.id))) continue;

      const deliveryDate = item.deliveryDate
        ? String(item.deliveryDate).slice(0, 10)
        : order.deliveryDate
          ? String(order.deliveryDate).slice(0, 10)
          : '';

      const qty = item.quantity != null ? Number(item.quantity) : null;

      // 提取 subsystem_set_qty 中数量 > 0 的状态作为"交期流向"选项
      const subsystemOptions: { status: string; label: string; qty: number }[] = [];
      const ssq = item.subsystem_set_qty;
      if (ssq && typeof ssq === 'object') {
        for (const [status, sqty] of Object.entries(ssq)) {
          if (Number(sqty) > 0) {
            subsystemOptions.push({
              status,
              label: STATUS_LABEL_MAP.get(status) || status,
              qty: Number(sqty),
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
        materialType: typeof item.materialType === 'string' ? item.materialType : '',
        materialName: typeof item.materialName === 'string' ? item.materialName : '',
        sizeSpec: typeof item.sizeSpec === 'string' ? item.sizeSpec : '',
        quantity: qty,
        quantityUnit: typeof item.quantityUnit === 'string' ? item.quantityUnit : '',
        currentDeliveryDate: deliveryDate,
        currentDeliveryDiscount: item.deliveryDiscount != null ? Number(item.deliveryDiscount) : null,
        dealAmount: orderDealAmount,
        changeQuantity: qty,
        newDeliveryDate: '',
        newDeliveryDiscount: null,
        remark: '',
        itemId: String(item.id),
        subsystemOptions,
        changeTarget: subsystemOptions.length === 1 ? subsystemOptions[0]!.status : null,
      });
    }
  }
  return rows;
}

// ── AG Grid 自定义列头组件 ────────────────────────────────────────

/** 带必填星号的列头 */
const RequiredHeader = (params: IHeaderParams) => (
  <span className={styles.inlineFlex}>
    <span className={styles.support_error}>*</span>
    {params.displayName}
  </span>
);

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

/** 新交期（可编辑 DatePicker，必填） */
const NewDeliveryDateCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateOrderRow | DeliveryDateDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <DatePicker
      size="small"
      value={data.newDeliveryDate ? dayjs(data.newDeliveryDate) : null}
      placeholder="必填"
      status={!data.newDeliveryDate ? 'error' : undefined}
      className={styles.rounded}
      onChange={(date) => ctx.onFieldChange(data.key, 'newDeliveryDate', date ? date.format('YYYY-MM-DD') : '')}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 新交期折减（可编辑 InputNumber，>0 且 ≤ 成交金额） */
const NewDeliveryDiscountCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateOrderRow | DeliveryDateDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  const max = data.dealAmount != null ? Number(data.dealAmount) : undefined;
  return (
    <InputNumber
      size="small"
      value={data.newDeliveryDiscount}
      placeholder="请输入"
      min={0.01}
      max={max}
      step={0.01}
      precision={2}
      className={styles.w100}
      onChange={(val) => ctx.onFieldChange(data.key, 'newDeliveryDiscount', val)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 交期流向（下拉单选，选项来自 subsystem_set_qty 中 qty > 0 的状态） */
const ChangeTargetCell = (params: ICellRendererParams<DeliveryDateDetailRow>) => {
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
      value={data.changeTarget}
      placeholder="请选择"
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'changeTarget', v)}
      onClick={(e) => e.stopPropagation()}
      options={options.map((opt) => ({
        value: opt.status,
        label: `${opt.label}(${opt.qty})`,
      }))}
    />
  );
};

/** 更改交期数量（可编辑 InputNumber，>0 且 ≤ 数量的正整数，仅明细模式） */
const ChangeQuantityCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  // 选了子系统 → max = 该阶段套数；未选择或全部在订单管 → max = 明细行数量
  const max = (() => {
    if (data.changeTarget && data.subsystemOptions.length > 0) {
      const target = data.subsystemOptions.find((o) => o.status === data.changeTarget);
      if (target) return target.qty;
    }
    return data.quantity != null ? Math.floor(Number(data.quantity)) : undefined;
  })();
  return (
    <InputNumber
      size="small"
      value={data.changeQuantity}
      placeholder="请输入"
      min={1}
      max={max}
      step={1}
      precision={0}
      className={styles.w100}
      onChange={(val) => ctx.onFieldChange(data.key, 'changeQuantity', val)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 更改原因（可编辑） */
const RemarkCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateOrderRow | DeliveryDateDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <Input
      size="small"
      value={data.remark}
      placeholder="请输入"
      className={styles.w100}
      onChange={(e) => ctx.onFieldChange(data.key, 'remark', e.target.value)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 删除操作 */
const DeleteCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateOrderRow | DeliveryDateDetailRow | undefined;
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

/** 明细模式操作列：复制 + 删除（仅用于 detail 模式） */
const DetailActionCell = (params: ICellRendererParams) => {
  const data = params.data as DeliveryDateDetailRow | undefined;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <Space size={4}>
      {ctx.onCopy && (
        <a
          className={styles.colored3}
          onClick={(e) => {
            e.stopPropagation();
            ctx.onCopy!(data);
          }}
        >
          <CopyOutlined />
        </a>
      )}
      <a
        className={styles.colored2}
        onClick={(e) => {
          e.stopPropagation();
          ctx.onDelete(data.key);
        }}
      >
        <DeleteOutlined />
      </a>
    </Space>
  );
};

// ── 列定义 ────────────────────────────────────────────────────────

const defaultColDef: ColDef = {
  resizable: true,
  suppressMovable: true,
  sortable: false,
  filter: false,
};

function getOrderColumns(): ColDef<DeliveryDateOrderRow>[] {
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
    { headerName: '当前交期', field: 'currentDeliveryDate', width: 110 },
    {
      headerName: '当前交期折减',
      field: 'currentDeliveryDiscount',
      width: 120,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '成交金额',
      field: 'dealAmount',
      width: 110,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '新交期',
      field: 'newDeliveryDate',
      width: 150,
      headerComponent: RequiredHeader,
      cellRenderer: NewDeliveryDateCell,
    },
    {
      headerName: '新交期折减',
      field: 'newDeliveryDiscount',
      width: 130,
      cellRenderer: NewDeliveryDiscountCell,
    },
    {
      headerName: '更改原因',
      field: 'remark',
      minWidth: 150,
      flex: 1,
      cellRenderer: RemarkCell,
    },
    {
      headerName: '操作',
      width: 60,
      pinned: 'right',
      cellRenderer: DeleteCell,
    },
  ];
}

function getDetailColumns(): ColDef<DeliveryDateDetailRow>[] {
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
    { headerName: '当前交期', field: 'currentDeliveryDate', width: 110 },
    {
      headerName: '当前交期折减',
      field: 'currentDeliveryDiscount',
      width: 120,
      cellRenderer: CurrencyCell,
    },
    {
      headerName: '交期流向',
      field: 'changeTarget',
      width: 150,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '更改交期后消息发往哪个子系统，括号内为该阶段的套数' },
      cellRenderer: ChangeTargetCell,
    },
    {
      headerName: '更改交期数量',
      field: 'changeQuantity',
      width: 130,
      headerComponent: RequiredHeader,
      cellRenderer: ChangeQuantityCell,
    },
    {
      headerName: '新交期',
      field: 'newDeliveryDate',
      width: 150,
      headerComponent: RequiredHeader,
      cellRenderer: NewDeliveryDateCell,
    },
    {
      headerName: '新交期折减',
      field: 'newDeliveryDiscount',
      width: 130,
      cellRenderer: NewDeliveryDiscountCell,
    },
    {
      headerName: '更改原因',
      field: 'remark',
      minWidth: 150,
      flex: 1,
      cellRenderer: RemarkCell,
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

 
export default function ChangeDeliveryDateModal({
  open,
  records,
  defaultMode,
  onClose,
  onSuccess,
}: ChangeDeliveryDateModalProps) {
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();

  const [mode, setMode] = useState<DeliveryDateMode>(defaultMode);
  const [orderRows, setOrderRows] = useState<DeliveryDateOrderRow[]>([]);
  const [detailRows, setDetailRows] = useState<DeliveryDateDetailRow[]>([]);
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

      const fetchedOrders: OrderRow[] = [];
      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value?.data) {
          fetchedOrders.push(result.value.data);
        }
      });

      if (isDetailOrigin) {
        // 明细视图打开：
        // - 订单模式：展示明细所在的订单
        const orderIdsWithSelectedItems = new Set<string>();
        for (const order of fetchedOrders) {
          const items = (order.items ?? []) as OrderItemRecord[];
          for (const item of items) {
            if (selectedItemIds.has(String(item.id))) {
              orderIdsWithSelectedItems.add(String(order.id));
              break;
            }
          }
        }
        setOrderRows(buildOrderRows(fetchedOrders, orderIdsWithSelectedItems));
        // - 明细模式：只展示选中的明细行
        setDetailRows(buildDetailRows(fetchedOrders, selectedItemIds));
      } else {
        // 订单视图打开：
        // - 订单模式：展示选中的订单
        setOrderRows(buildOrderRows(fetchedOrders));
        // - 明细模式：展示订单下所有非作废明细行
        setDetailRows(buildDetailRows(fetchedOrders));
      }
    } catch {
      message.error('获取订单详情失败');
    } finally {
      setLoading(false);
    }
  }, [records, defaultMode, apiClient, message]);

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
    (key: string, field: string, value: string | number | null) => {
      setOrderRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  const handleDetailFieldChange = useCallback(
    (key: string, field: string, value: string | number | null) => {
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

  // ── 复制行（仅明细模式，用于拆分同一明细到不同交期） ──────────────

  const handleDetailCopy = useCallback((sourceRow: DeliveryDateDetailRow) => {
    setDetailRows((prev) => {
      const idx = prev.findIndex((r) => r.key === sourceRow.key);
      if (idx < 0) return prev;
      const copiedRow: DeliveryDateDetailRow = {
        ...sourceRow,
        key: nextKey(),
        changeQuantity: null,
        newDeliveryDate: '',
        newDeliveryDiscount: null,
        remark: '',
        changeTarget: sourceRow.subsystemOptions.length === 1 ? sourceRow!.subsystemOptions[0]!.status : null,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copiedRow);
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
        message.warning('没有需要更改交期的订单');
        return;
      }
      setSubmitting(true);
      try {
        const results = await Promise.allSettled(
          orderRows.map((row) =>
            apiClient.post(`/sales-orders/${row.orderId}/change-delivery-date`, {
              delivery_date: row.newDeliveryDate,
              delivery_discount: row.newDeliveryDiscount ?? undefined,
              remark: row.remark || undefined,
            }),
          ),
        );
        const success = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - success;
        if (failed === 0) {
          message.success(`更改交期成功，共 ${success} 个订单`);
        } else {
          message.warning(`成功 ${success} 个，失败 ${failed} 个`);
        }
        onClose();
        onSuccess();
      } catch {
        message.error('更改交期失败');
      } finally {
        setSubmitting(false);
      }
    } else {
      // 更改明细交期
      if (detailRows.length === 0) {
        message.warning('没有需要更改交期的明细行');
        return;
      }
      setSubmitting(true);
      try {
        // 按 (订单ID, 新交期) 分组，因为同一个 API 调用只能传一个 delivery_date
        const grouped = new Map<string, DeliveryDateDetailRow[]>();
        for (const row of detailRows) {
          const groupKey = `${row.orderId}__${row.newDeliveryDate}`;
          const list = grouped.get(groupKey) || [];
          list.push(row);
          grouped.set(groupKey, list);
        }

        const results = await Promise.allSettled(
          [...grouped.entries()].map(([, groupRows]) => {
            const orderId = groupRows[0]!.orderId;
            const deliveryDate = groupRows[0]!.newDeliveryDate;
            // 同组内同一 itemId 可能有多行（拆分场景），需要去重合并
            const mergedQtyMap = new Map<string, number>();
            for (const r of groupRows) {
              mergedQtyMap.set(r.itemId, (mergedQtyMap.get(r.itemId) ?? 0) + (r.changeQuantity ?? 0));
            }
            const uniqueItemIds = [...mergedQtyMap.keys()];
            return apiClient.post(`/sales-orders/${orderId}/change-delivery-date`, {
              delivery_date: deliveryDate,
              item_ids: uniqueItemIds,
              change_quantities: uniqueItemIds.map((itemId) => ({
                item_id: itemId,
                quantity: mergedQtyMap.get(itemId),
              })),
              delivery_discount: groupRows[0]!.newDeliveryDiscount ?? undefined,
              remark: groupRows
                .map((r) => {
                  const parts = [r.materialName];
                  if (r.remark) parts.push(r.remark);
                  return parts.join(' - ');
                })
                .filter((s) => s !== '')
                .join('；') || undefined,
            });
          }),
        );

        const success = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - success;
        if (failed === 0) {
          message.success(`更改交期成功，共 ${detailRows.length} 个明细行`);
        } else {
          message.warning(`成功 ${success} 组，失败 ${failed} 组`);
        }
        onClose();
        onSuccess();
      } catch {
        message.error('更改交期失败');
      } finally {
        setSubmitting(false);
      }
    }
  }, [mode, orderRows, detailRows, apiClient, message, onClose, onSuccess]);

  const handleSubmit = useCallback(() => {
    const rows = mode === 'order' ? orderRows : detailRows;
    const count = rows.length;
    if (count === 0) {
      message.warning(mode === 'order' ? '没有需要更改交期的订单' : '没有需要更改交期的明细行');
      return;
    }
    // 必填校验：新交期
    const missingDate = rows.filter((r) => !r.newDeliveryDate);
    if (missingDate.length > 0) {
      message.warning(`有 ${missingDate.length} 行的「新交期」未填写`);
      return;
    }
    // 明细模式额外校验：更改交期数量
    if (mode === 'detail') {
      const detRows = rows as DeliveryDateDetailRow[];
      const invalidQty = detRows.filter(
        (r) => r.changeQuantity == null || r.changeQuantity <= 0,
      );
      if (invalidQty.length > 0) {
        message.warning(`有 ${invalidQty.length} 行的「更改交期数量」无效`);
        return;
      }
      const overQty = detRows.filter(
        (r) => r.quantity != null && r.changeQuantity != null && r.changeQuantity > r.quantity,
      );
      if (overQty.length > 0) {
        message.warning(`有 ${overQty.length} 行的「更改交期数量」超过了原数量`);
        return;
      }
      // 校验同一明细行（itemId）拆分后的更改交期数量合计不超过原数量
      const itemQtyMap = new Map<string, { total: number; original: number | null }>();
      for (const r of detRows) {
        const entry = itemQtyMap.get(r.itemId);
        if (entry) {
          entry.total += r.changeQuantity ?? 0;
        } else {
          itemQtyMap.set(r.itemId, { total: r.changeQuantity ?? 0, original: r.quantity });
        }
      }
      const overTotalItems: string[] = [];
      itemQtyMap.forEach((v, itemId) => {
        if (v.original != null && v.total > v.original) overTotalItems.push(itemId);
      });
      if (overTotalItems.length > 0) {
        message.warning(`有 ${overTotalItems.length} 个明细的「更改交期数量」合计超过了原数量`);
        return;
      }
    }
    // 校验新交期折减（如果填写了需要 > 0 且 ≤ 成交金额）
    const invalidDiscount = rows.filter((r) => {
      const v = (r as DeliveryDateOrderRow | DeliveryDateDetailRow).newDeliveryDiscount;
      if (v == null) return false;
      if (v <= 0) return true;
      const deal = (r as DeliveryDateOrderRow | DeliveryDateDetailRow).dealAmount;
      if (deal != null && v > deal) return true;
      return false;
    });
    if (invalidDiscount.length > 0) {
      message.warning(`有 ${invalidDiscount.length} 行的「新交期折减」不合法（须 > 0 且 ≤ 成交金额）`);
      return;
    }

    modal.confirm({
      title: '确认更改交期',
      content:
        mode === 'order'
          ? `确定要更改 ${count} 个订单的交期吗？`
          : `确定要更改 ${count} 个明细行的交期吗？`,
      okText: '确认',
      cancelText: '取消',
      onOk: doSubmit,
    });
  }, [mode, orderRows, detailRows, message, modal, doSubmit]);

  // ── 当前数据行数 ──────────────────────────────────────────────────

  const currentRowCount = mode === 'order' ? orderRows.length : detailRows.length;

  return (
    <Modal
      title="更改交期"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={submitting}
      width={1600}
      okText={`确认更改 (${currentRowCount})`}
      cancelText="取消"
      okButtonProps={{ disabled: currentRowCount === 0 }}
      destroyOnHidden
    >
      {/* 模式选择：带勾选图标的 Tab 样式（与 VoidConfirmModal 一致） */}
      <div className={styles.flexRow}>
        {([
          { label: '更改订单交期', value: 'order' as DeliveryDateMode },
          { label: '更改明细交期', value: 'detail' as DeliveryDateMode },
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
            没有需要更改交期的订单
          </div>
        ) : (
          <div className={styles.styled}>
            <AgGridCrudPage<DeliveryDateOrderRow>
              rowData={orderRows}
              columnDefs={orderColumnDefs}
              defaultColDef={defaultColDef}
              context={orderGridContext}
              getRowId={(params) => params.data?.key ?? ''}
              headerHeight={36}
              rowHeight={40}
              suppressCellFocus
              animateRows={false}
              showToolbar={false}
              enableRowSelection={false}
            />
          </div>
        )
      ) : detailRows.length === 0 ? (
        <div className={styles.padded2}>
          没有需要更改交期的明细行
        </div>
      ) : (
        <div className={styles.styled}>
          <AgGridCrudPage<DeliveryDateDetailRow>
            rowData={detailRows}
            columnDefs={detailColumnDefs}
            defaultColDef={defaultColDef}
            context={detailGridContext}
            getRowId={(params) => params.data?.key ?? ''}
            headerHeight={36}
            rowHeight={40}
            suppressCellFocus
            animateRows={false}
            showToolbar={false}
            enableRowSelection={false}
          />
        </div>
      )}
    </Modal>
  );
}
