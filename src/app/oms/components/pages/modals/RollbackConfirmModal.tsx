'use client';

/**
 * 回退确认弹框
 * 参考 VoidConfirmModal 的 AG Grid + Modal 模式
 * 支持套级回退：用户选择回退流向（从哪个状态退）、回退数量、回退原因
 */

import { DeleteOutlined, CopyOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Spin, useSiteConfig, Modal, AgGridCrudPage } from '@pane/web-core';
import {
  ORDER_STATUS_OPTIONS,
  ITEM_ROLLBACK_LABELS,
} from '@pane-pane-order/shared';
import type { ColDef, ICellRendererParams, IHeaderParams } from '@pane/web-core';
import { InputNumber, Input, Select, App, Tooltip } from 'antd';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

import styles from './RollbackConfirmModal.module.css';

import type { OrderRecord } from '@/types/mdm-relations';

const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

/** 回退后的目标状态映射（与后端 ITEM_STATE_CHAIN 保持一致） */
const ROLLBACK_TARGET_MAP: Record<string, string> = {
  PREPARING: 'PRODUCTION_CONFIRM',
  PRODUCING: 'PREPARING',
  PRODUCED: 'PRODUCING',
  WAREHOUSED: 'PRODUCED',
  PENDING_SORT: 'WAREHOUSED',
  PENDING_SHIP: 'PENDING_SORT',
  SHIPPED: 'PENDING_SHIP',
  RECEIVED: 'SHIPPED',
  COMPLETED: 'RECEIVED',
};

// ── 类型 ──────────────────────────────────────────────────────────

interface RollbackConfirmModalProps {
  open: boolean;
  orderIds: string[];
  /** 可选：仅展示这些明细行（用于明细视图选中特定 item 的场景） */
  itemIds?: string[];
  onClose: () => void;
  onSuccess: () => void;
}

/** 回退明细行（每行对应一个明细 item，用户通过下拉选择回退流向） */
interface RollbackDetailRow {
  key: string;
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  materialName: string;
  sizeSpec: string;
  quantity: number | null;
  quantityUnit: string;
  itemId: string;
  /** subsystem_set_qty 中可回退的状态选项 */
  subsystemOptions: { status: string; label: string; qty: number }[];
  /** 用户选择的回退流向（从哪个状态退） */
  rollbackTarget: string | null;
  /** 用户输入的回退数量 */
  rollbackQty: number | null;
  /** 回退原因 */
  rollbackReason: string;
}

type EditableField = 'rollbackTarget' | 'rollbackQty' | 'rollbackReason';

/** AG Grid context */
interface GridContext {
  onFieldChange: (key: string, field: EditableField, value: string | number | null) => void;
  onDelete: (key: string) => void;
  onCopy: (key: string) => void;
}

// ── 唯一 key 生成 ──────────────────────────────────────────────────

let keySeq = 0;
function nextKey() {
  return `rb_${++keySeq}_${Date.now()}`;
}

// ── 构建行数据 ────────────────────────────────────────────────────

function buildDetailRows(orders: OrderRecord[], filterItemIds?: string[]): RollbackDetailRow[] {
  const rows: RollbackDetailRow[] = [];
  for (const order of orders) {
    const items = order.items || [];
    const orderId = String(order.id);
    const orderNo = order.order_no || '';
    const partnerName = order.partner_name || '';
    const brandName = order.partner_brand_name || '';

    for (const item of items) {
      if (item.status === 'VOIDED') continue;

      // 如果指定了 itemIds，只展示选中的明细
      if (filterItemIds && filterItemIds.length > 0 && !filterItemIds.includes(String(item.id))) {
        continue;
      }

      const ssq = item.subsystem_set_qty as Record<string, number> | null;
      const itemStatus = item.status as string;
      if (!itemStatus) continue;

      // 如果 ssq 不存在，降级（整套数量在当前状态）
      const effectiveSsq: Record<string, number> =
        ssq && typeof ssq === 'object'
          ? ssq
          : { [itemStatus]: Number(item.quantity) || 0 };

      // 提取可回退的状态选项
      const subsystemOptions: { status: string; label: string; qty: number }[] = [];
      for (const [status, qty] of Object.entries(effectiveSsq)) {
        if (Number(qty) > 0 && ITEM_ROLLBACK_LABELS[status]) {
          subsystemOptions.push({
            status,
            label: STATUS_LABEL_MAP.get(status) || status,
            qty: Number(qty),
          });
        }
      }

      // 没有可回退的状态 → 跳过该明细
      if (subsystemOptions.length === 0) continue;

      // 处理 size_spec（可能是对象）
      let sizeSpec = '';
      if (item.size_spec != null) {
        const sizeSpecValue = item.size_spec;
        sizeSpec = typeof sizeSpecValue === 'object' && sizeSpecValue !== null
          ? ((sizeSpecValue as { label?: string }).label || (sizeSpecValue as { name?: string }).name || JSON.stringify(sizeSpecValue))
          : String(sizeSpecValue);
      }

      rows.push({
        key: nextKey(),
        orderId,
        orderNo: String(orderNo),
        partnerName: String(partnerName),
        brandName: String(brandName),
        materialName: String(item.material_name ?? ''),
        sizeSpec,
        quantity: item.quantity != null ? Number(item.quantity) : null,
        quantityUnit: String(item.quantity_unit ?? ''),
        itemId: String(item.id),
        subsystemOptions,
        // 只有一个选项时自动选中
        rollbackTarget: subsystemOptions.length === 1 ? subsystemOptions[0]!.status : null,
        rollbackQty: subsystemOptions.length === 1 ? subsystemOptions[0]!.qty : null,
        rollbackReason: '',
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

/** 回退流向（下拉单选，选项来自 subsystem_set_qty 中可回退的状态） */
const RollbackTargetCell = (params: ICellRendererParams<RollbackDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  const options = data.subsystemOptions || [];
  if (options.length === 0) {
    return <span className={styles.text_helper}>无可回退状态</span>;
  }
  return (
    <Select
      size="small"
      value={data.rollbackTarget}
      placeholder="请选择"
      className={styles.w100}
      onChange={(v) => {
        ctx.onFieldChange(data.key, 'rollbackTarget', v);
        // 自动更新回退数量为该状态的可用数量
        const opt = options.find((o) => o.status === v);
        if (opt) {
          ctx.onFieldChange(data.key, 'rollbackQty', opt.qty);
        }
      }}
      onClick={(e) => e.stopPropagation()}
      options={options.map((opt) => ({
        value: opt.status,
        label: `${opt.label}(${opt.qty})`,
      }))}
    />
  );
};

/** 回退数量（可编辑，必填，max 取决于回退流向选择） */
const RollbackQtyCell = (params: ICellRendererParams<RollbackDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  const maxQty = (() => {
    if (data.rollbackTarget && data.subsystemOptions.length > 0) {
      const target = data.subsystemOptions.find((o) => o.status === data.rollbackTarget);
      if (target) return target.qty;
    }
    return data.quantity != null ? Math.floor(Number(data.quantity)) : undefined;
  })();
  return (
    <InputNumber
      size="small"
      value={data.rollbackQty}
      min={0}
      max={maxQty}
      precision={0}
      placeholder="必填"
      status={data.rollbackQty == null ? 'error' : undefined}
      className={styles.w100}
      onChange={(v) => ctx.onFieldChange(data.key, 'rollbackQty', v)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 回退原因（可编辑） */
const RollbackReasonCell = (params: ICellRendererParams<RollbackDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <Input
      size="small"
      value={data.rollbackReason}
      placeholder="请输入"
      className={styles.w100}
      onChange={(e) => ctx.onFieldChange(data.key, 'rollbackReason', e.target.value)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 回退后状态（根据回退流向自动计算） */
const RollbackResultCell = (params: ICellRendererParams<RollbackDetailRow>) => {
  const data = params.data;
  if (!data || !data.rollbackTarget) {
    return <span className={styles.text_disabled}>-</span>;
  }
  const targetStatus = ROLLBACK_TARGET_MAP[data.rollbackTarget];
  if (!targetStatus) return <span className={styles.text_disabled}>-</span>;
  const label = STATUS_LABEL_MAP.get(targetStatus) || targetStatus;
  return <span>{label}</span>;
};

/** 操作列：复制 + 删除 */
const ActionCell = (params: ICellRendererParams<RollbackDetailRow>) => {
  const data = params.data;
  const ctx = params.context as GridContext;
  if (!data) return null;
  return (
    <span className={styles.inlineFlex2}>
      <a
        className={styles.colored2}
        onClick={(e) => {
          e.stopPropagation();
          ctx.onCopy(data.key);
        }}
      >
        <CopyOutlined />
      </a>
      <a
        className={styles.colored3}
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

function getColumns(): ColDef<RollbackDetailRow>[] {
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
    {
      headerName: '回退流向',
      field: 'rollbackTarget',
      width: 150,
      headerComponent: TooltipHeader,
      headerComponentParams: { tooltipText: '选择从哪个生产阶段回退，括号内为该阶段的套数', required: true },
      cellRenderer: RollbackTargetCell,
    },
    {
      headerName: '回退数量',
      field: 'rollbackQty',
      width: 110,
      headerComponent: RequiredHeader,
      cellRenderer: RollbackQtyCell,
    },
    {
      headerName: '回退后状态',
      field: 'rollbackTarget',
      width: 130,
      cellRenderer: RollbackResultCell,
    },
    {
      headerName: '回退原因',
      field: 'rollbackReason',
      minWidth: 150,
      flex: 1,
      cellRenderer: RollbackReasonCell,
    },
    {
      headerName: '操作',
      width: 80,
      pinned: 'right',
      cellRenderer: ActionCell,
    },
  ];
}

// ── 主组件 ────────────────────────────────────────────────────────

 
export default function RollbackConfirmModal({
  open,
  orderIds,
  itemIds,
  onClose,
  onSuccess,
}: RollbackConfirmModalProps) {
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();

  const [rows, setRows] = useState<RollbackDetailRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ── 获取数据并构建行 ────────────────────────────────────────────

  const fetchAndBuildData = useCallback(async () => {
    if (!orderIds.length) return;
    setLoading(true);
    try {
      const results = await Promise.allSettled(
        orderIds.map((id) => apiClient.get(`/sales-orders/${id}`)),
      );

      const fetchedOrders: OrderRecord[] = [];
      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value?.data) {
          fetchedOrders.push(result.value.data);
        }
      });

      setRows(buildDetailRows(fetchedOrders, itemIds));
    } catch {
      message.error('获取订单详情失败');
    } finally {
      setLoading(false);
    }
  }, [orderIds, itemIds, apiClient, message]);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setRows([]);
    }
  }

  useEffect(() => {
    if (!open) return;
    void (async () => {
      await Promise.resolve();
      fetchAndBuildData();
    })();
  }, [open, fetchAndBuildData]);

  // ── 字段编辑回调 ────────────────────────────────────────────────

  const handleFieldChange = useCallback(
    (key: string, field: EditableField, value: string | number | null) => {
      setRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  // ── 删除行 ──────────────────────────────────────────────────────

  const handleDelete = useCallback((key: string) => {
    setRows((prev) => prev.filter((row) => row.key !== key));
  }, []);

  // ── 复制行（插入到原行下方，清空可编辑字段） ────────────────────

  const handleCopy = useCallback((key: string) => {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key);
      if (idx < 0) return prev;
      const source = prev[idx]!;
      const copy: RollbackDetailRow = {
        ...source,
        key: nextKey(),
        rollbackQty: null,
        rollbackReason: '',
        rollbackTarget: source.subsystemOptions.length === 1 ? source.subsystemOptions[0]!.status : null,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  }, []);

  // ── AG Grid context ────────────────────────────────────────────

  const gridContext: GridContext = useMemo(
    () => ({
      onFieldChange: handleFieldChange,
      onDelete: handleDelete,
      onCopy: handleCopy,
    }),
    [handleFieldChange, handleDelete, handleCopy],
  );

  const columnDefs = useMemo(() => getColumns(), []);

  // ── 活动行（已选择回退流向且数量 > 0 的行） ────────────────────

  const activeRows = useMemo(
    () => rows.filter((r) => r.rollbackTarget && r.rollbackQty != null && r.rollbackQty > 0),
    [rows],
  );

  // ── 提交 ────────────────────────────────────────────────────────

  const doSubmit = useCallback(async () => {
    if (activeRows.length === 0) {
      message.warning('没有需要回退的明细行');
      return;
    }
    setSubmitting(true);
    try {
      // 按订单分组
      const grouped = new Map<string, { item_id: string; from_status: string; qty: number }[]>();
      for (const row of activeRows) {
        const list = grouped.get(row.orderId) || [];
        list.push({
          item_id: row.itemId,
          from_status: row.rollbackTarget!,
          qty: row.rollbackQty!,
        });
        grouped.set(row.orderId, list);
      }

      const results = await Promise.allSettled(
        [...grouped.entries()].map(([orderId, operations]) =>
          apiClient.post(`/sales-orders/${orderId}/items/rollback`, {
            operations,
            remark: activeRows
              .filter((r) => r.orderId === orderId && r.rollbackReason)
              .map((r) => `${r.materialName}: ${r.rollbackReason}`)
              .join('；') || undefined,
          }),
        ),
      );

      const success = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - success;
      if (failed === 0) {
        message.success(`回退成功，共 ${activeRows.length} 项`);
      } else {
        message.warning(`成功 ${success} 个订单，失败 ${failed} 个`);
      }
      onClose();
      onSuccess();
    } catch {
      message.error('回退失败');
    } finally {
      setSubmitting(false);
    }
  }, [activeRows, apiClient, message, onClose, onSuccess]);

  const handleSubmit = useCallback(() => {
    if (activeRows.length === 0) {
      message.warning('请设置要回退的数量');
      return;
    }
    // 校验：必须选择回退流向
    const missingTarget = rows.filter((r) => !r.rollbackTarget && r.rollbackQty != null && r.rollbackQty > 0);
    if (missingTarget.length > 0) {
      message.warning(`有 ${missingTarget.length} 行未选择回退流向`);
      return;
    }
    modal.confirm({
      title: '确认回退',
      content: `确定要回退 ${activeRows.length} 个明细行吗？`,
      okText: '确认',
      cancelText: '取消',
      onOk: doSubmit,
    });
  }, [activeRows, rows, message, modal, doSubmit]);

  return (
    <Modal
      title="套级回退"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={submitting}
      width={1500}
      okText={`确认回退 (${activeRows.length})`}
      cancelText="取消"
      okButtonProps={{ disabled: activeRows.length === 0 }}
      destroyOnHidden
    >
      {loading ? (
        <div className={styles.padded}>
          <Spin description="加载中..." />
        </div>
      ) : rows.length === 0 ? (
        <div className={styles.padded2}>
          没有可回退的明细行
        </div>
      ) : (
        <div className={styles.styled}>
          <AgGridCrudPage<RollbackDetailRow>
            rowData={rows}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            context={gridContext}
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
