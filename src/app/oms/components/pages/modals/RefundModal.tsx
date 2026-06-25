'use client';

/**
 * 退款弹框
 * 参考 PaymentInModal 的 AG Grid + Modal 模式
 * 每行对应一个分组（入账类型+支付方式聚合后），用户可针对每个分组填写退款方式、退款金额、原因、附件
 */

import { PaperClipOutlined, DeleteOutlined } from '@ant-design/icons';
import { Modal, AgGridCrudPage } from '@pane/web-core';
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from '@pane-pane-order/shared';
import type { ColDef, ICellRendererParams, IHeaderParams } from '@pane/web-core';
import { Select, InputNumber, Input, Button, App } from 'antd';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

import AttachmentManagerModal from '../../common/AttachmentManagerModal';


import styles from './RefundModal.module.css';

import { fetchPaymentEntries, submitRefund, uploadFile, getFileDownloadUrl } from '@/services/orders';
import type { PaymentEntry, RefundPayload } from '@/services/orders';


/** 带必填星号的列头 */
const RequiredHeader = (params: IHeaderParams) => (
  <span className={styles.inlineFlex}>
    <span className={styles.support_error}>*</span>
    {params.displayName}
  </span>
);



// Order row type for modal props (broader than OrderRecord)
type OrderRow = { id?: string | number } & Record<string, unknown>;

const PAYMENT_METHOD_LABEL_MAP = new Map<string, string>(
  PAYMENT_METHOD_OPTIONS.map((opt) => [opt.value, opt.label]),
);

const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

/**
 * 根据付款方式返回可选的退款方式列表
 * - 信用金付的 → 只能退信用金
 * - 储蓄金 / 其他 付的 → 可退储蓄金、其他
 */
function getRefundMethodOptions(paymentMethod: string) {
  if (paymentMethod === 'CREDIT') {
    return [{ value: 'CREDIT', label: '信用金' }];
  }
  return [
    { value: 'SAVINGS', label: '储蓄金' },
    { value: 'OFFLINE', label: '其他' },
  ];
}

/**
 * 前端 paymentMethod（getPaymentEntries 返回的 method）→ 后端 deductAccount
 * SAVINGS → 'SAVINGS', CREDIT → 'CREDIT', DEPOSIT_OFFSET → 'DEPOSIT', OFFLINE → ''
 */
function paymentMethodToDeductAccount(paymentMethod: string): string {
  const map: Record<string, string> = {
    SAVINGS: 'SAVINGS',
    CREDIT: 'CREDIT',
    DEPOSIT_OFFSET: 'DEPOSIT',
  };
  return map[paymentMethod] ?? '';
}

// ── 类型 ──────────────────────────────────────────────────────────

interface AttachmentInfo {
  uid: string;
  name: string;
  fileId?: string;
  uploading?: boolean;
  file?: File;
}

interface RefundModalProps {
  open: boolean;
  records: OrderRow[];
  onClose: () => void;
  onSuccess: () => void;
}

/** 退款弹框行数据：每行对应一个分组（入账类型+支付方式聚合后） */
interface RefundRow {
  key: string;
  // 订单信息（每行都显示）
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  status: string;
  statusLabel: string;
  deliveryDate: string;
  dealAmount: number | null;
  // 分组聚合信息（只读）
  paymentType: string;        // 入账类型（中文）：定金、进度款
  paymentMethod: string;      // 支付方式 code：SAVINGS、CREDIT、OFFLINE、DEPOSIT_OFFSET
  paymentMethodLabel: string; // 支付方式（中文）：储蓄金、信用金、其他、定金冲抵
  paidAmount: number;         // 收款金额（分组聚合后的净额）
  // 退款输入
  refundMethod: string;       // 退款方式 code：CREDIT、SAVINGS、OFFLINE
  refundAmount: number | null;
  remark: string;
  attachments: AttachmentInfo[];
  // 分组标记（用于行间分隔线）
  isFirstInOrder: boolean;
  orderEntryCount: number;
}

/** AG Grid context，用于在 cellRenderer 中回调父组件操作 */
interface GridContext {
  onFieldChange: (key: string, field: 'refundMethod' | 'refundAmount' | 'remark', value: string | number | null) => void;
  onDelete: (key: string) => void;
  onAddAttachment: (key: string, files: FileList) => void;
  onRemoveAttachment: (key: string, uid: string) => void;
  onOpenAttachmentModal: (key: string) => void;
  /** 币种单位（从租户主数据接口获取，当前为模拟值） */
  currencyUnit: string;
}

// ── 唯一 key 生成 ──────────────────────────────────────────────────

let keySeq = 0;
function nextKey() {
  return `rf_${++keySeq}_${Date.now()}`;
}

// ── 构建退款行数据（后端已按 type+method 分组聚合） ───────────────────────────

function buildRows(
  records: OrderRow[],
  entriesMap: Map<string, PaymentEntry[]>,
): RefundRow[] {
  const rows: RefundRow[] = [];

  for (const r of records) {
    const orderId = String(r.id);
    const orderNo = typeof r.order_no === 'string' ? r.order_no : '';
    const partnerName = typeof r.partner_name === 'string' ? r.partner_name : '';
    const brandName = typeof r.partner_brand_name === 'string' ? r.partner_brand_name : '';
    const status = typeof r.status === 'string' ? r.status : '';
    const statusLabel = typeof r.status === 'string' ? (STATUS_LABEL_MAP.get(r.status) || r.status) : '';
    const deliveryDate = typeof r.delivery_date === 'string' ? r.delivery_date.slice(0, 10) : '';
    const dealAmount = typeof r.deal_amount === 'number' ? r.deal_amount : null;
    const entries = entriesMap.get(orderId) ?? [];

    entries.forEach((entry, idx) => {
      rows.push({
        key: nextKey(),
        orderId,
        orderNo,
        partnerName,
        brandName,
        status,
        statusLabel,
        deliveryDate,
        dealAmount,
        paymentType: entry.type,
        paymentMethod: entry.method,
        paymentMethodLabel: PAYMENT_METHOD_LABEL_MAP.get(entry.method) || entry.method,
        paidAmount: entry.amount,
        // 信用金付的自动设置退款方式为信用金
        refundMethod: entry.method === 'CREDIT' ? 'CREDIT' : '',
        refundAmount: null,
        remark: '',
        attachments: [],
        isFirstInOrder: idx === 0,
        orderEntryCount: entries.length,
      });
    });
  }

  return rows;
}

// ── AG Grid cellRenderer 组件 ─────────────────────────────────────

/** 成交金额：格式化为 ¥12,345.00 */
const DealAmountCell = (params: ICellRendererParams<RefundRow>) => {
  const data = params.data;
  if (!data || data.dealAmount == null) return null;
  return (
    <span className={styles.fontVariantNumeric}>
      ¥{Number(data.dealAmount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </span>
  );
};

/** 收款金额：只读展示，格式化为 ¥12,345.00 */
const PaidAmountCell = (params: ICellRendererParams<RefundRow>) => {
  const data = params.data;
  if (!data) return null;
  return (
    <span className={styles.fontVariantNumeric}>
      ¥{data.paidAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </span>
  );
};

/** 退款方式：下拉选择，根据付款方式限制可选项 */
const RefundMethodCell = (params: ICellRendererParams<RefundRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;

  const isCreditOnly = data.paymentMethod === 'CREDIT';
  const options = getRefundMethodOptions(data.paymentMethod);

  return (
    <Select
      size="small"
      className={styles.w100}
      placeholder="请选择"
      value={data.refundMethod || undefined}
      options={options}
      disabled={isCreditOnly}
      onChange={(val) => ctx.onFieldChange(data.key, 'refundMethod', val)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 退款金额：可编辑输入，大于等于 0 且不超过已收金额 */
const RefundAmountCell = (params: ICellRendererParams<RefundRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;
  return (
    <div className={styles.flexAlign}>
      <InputNumber
        size="small"
        className={styles.styled}
        placeholder="请输入"
        min={0}
        max={data.paidAmount}
        precision={2}
        value={data.refundAmount}
        onChange={(val) => ctx.onFieldChange(data.key, 'refundAmount', val)}
        onClick={(e) => e.stopPropagation()}
      />
      <span className={styles.colored}>{ctx.currencyUnit}</span>
    </div>
  );
};

/** 原因：可编辑输入（需处理 IME 中文输入） */
const RemarkCell = (params: ICellRendererParams<RefundRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  const [localValue, setLocalValue] = useState(data?.remark ?? '');
  const composingRef = useRef(false);

  // 外部数据变更时同步本地值（非 IME 组合期间）
  useEffect(() => {
    if (!composingRef.current) {
      setLocalValue(data?.remark ?? '');
    }
  }, [data?.remark]);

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
        ctx.onFieldChange(data.key, 'remark', val);
      }}
      onChange={(e) => {
        setLocalValue(e.target.value);
        if (!composingRef.current) {
          ctx.onFieldChange(data.key, 'remark', e.target.value);
        }
      }}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

/** 附件：上传 / 管理 */
const AttachmentCell = (params: ICellRendererParams<RefundRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  const fileInputRef = useRef<HTMLInputElement>(null);
  if (!data) return null;

  const count = data.attachments.length;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (count === 0) {
      fileInputRef.current?.click();
    } else {
      ctx.onOpenAttachmentModal(data.key);
    }
  };

  return (
    <div className={styles.w100}>
      <a onClick={handleClick} className={styles.colored2}>
        <PaperClipOutlined /> {count}
      </a>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className={styles.hidden}
        onChange={(e) => {
          if (e.target.files) {
            ctx.onAddAttachment(data.key, e.target.files);
            if (e.target.files.length > 0) {
              ctx.onOpenAttachmentModal(data.key);
            }
          }
          e.target.value = '';
        }}
      />
    </div>
  );
};

/** 操作：删除 */
const ActionCell = (params: ICellRendererParams<RefundRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;
  return (
    <Button
      type="link"
      size="small"
      danger
      icon={<DeleteOutlined />}
      onClick={() => ctx.onDelete(data.key)}
    />
  );
};

// ── 组件 ──────────────────────────────────────────────────────────

 
export default function RefundModal({
  open,
  records,
  onClose,
  onSuccess,
}: RefundModalProps) {
  const { message } = App.useApp();
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [attachmentModalRowKey, setAttachmentModalRowKey] = useState<string | null>(null);

  // 弹框打开/关闭时重置状态（render-time adjustment）
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open && records.length > 0) {
      setLoading(true);
    } else if (!open) {
      setRows([]);
    }
  }

  // 弹框打开时从后端获取入账流水，构建行数据
  useEffect(() => {
    if (!open || records.length === 0) return;
    let cancelled = false;

    // 并行获取每个订单的入账流水
    const orderIds = records.map((r) => String(r.id));
    Promise.all(orderIds.map((id) => fetchPaymentEntries(id)))
      .then((results) => {
        if (cancelled) return;
        const entriesMap = new Map<string, PaymentEntry[]>();
        orderIds.forEach((id, idx) => entriesMap.set(id, results[idx]!));
        setRows(buildRows(records, entriesMap));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [open, records]);

  // ── 行操作 ──────────────────────────────────────────────────────

  const handleFieldChange = useCallback(
    (key: string, field: 'refundMethod' | 'refundAmount' | 'remark', value: string | number | null) => {
      setRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  const handleDelete = useCallback((key: string) => {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }, []);

  const handleAddAttachment = useCallback(async (key: string, files: FileList) => {
    // 先创建占位附件（显示上传中状态）
    const newAttachments: AttachmentInfo[] = Array.from(files).map((file) => ({
      uid: `att_${++keySeq}_${Date.now()}`,
      name: file.name,
      fileId: undefined,
      uploading: true,
      file,
    }));
    setRows((prev) =>
      prev.map((row) =>
        row.key === key
          ? { ...row, attachments: [...row.attachments, ...newAttachments] }
          : row,
      ),
    );

    // 并行上传所有文件
    const uploadPromises = newAttachments.map(async (att) => {
      try {
        const fileId = await uploadFile(att.file!);

        return { uid: att.uid, fileId };
      } catch (err) {
        console.error(`文件 ${att.name} 上传失败:`, err);
        return { uid: att.uid, fileId: undefined };
      }
    });

    const results = await Promise.all(uploadPromises);

    // 更新附件状态
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const updatedAttachments = row.attachments.map((att) => {
          const result = results.find((r) => r.uid === att.uid);
          if (result) {
            return {
              ...att,
              fileId: result.fileId,
              uploading: false,
              file: undefined, // 上传完成后释放 File 对象
            };
          }
          return att;
        });
        return { ...row, attachments: updatedAttachments };
      }),
    );
  }, []);

  const handleRemoveAttachment = useCallback((key: string, uid: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.key === key
          ? { ...row, attachments: row.attachments.filter((a) => a.uid !== uid) }
          : row,
      ),
    );
  }, []);

  // ── 提交 ────────────────────────────────────────────────────────

  const handleConfirm = useCallback(async () => {
    const refundRows = rows.filter((r) => r.refundAmount != null && r.refundAmount > 0);

    if (refundRows.length === 0) {
      message.warning('请至少填写一条退款金额');
      return;
    }

    for (const r of refundRows) {
      if (!r.refundMethod) {
        message.warning(
          `订单 ${r.orderNo} 的「${r.paymentType} - ${r.paymentMethodLabel}」请选择退款方式`,
        );
        return;
      }
      if (r.refundAmount! > r.paidAmount) {
        message.warning(
          `订单 ${r.orderNo} 的「${r.paymentType} - ${r.paymentMethodLabel}」退款金额不能超过收款 ¥${r.paidAmount.toLocaleString()}`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      // paymentType（中文） → refund_type（后端枚举）
      const typeMap: Record<string, 'DEPOSIT' | 'PROGRESS'> = {
        '定金': 'DEPOSIT',
        '进度款': 'PROGRESS',
      };

      const errors: string[] = [];
      // 逐条调用后端退款接口（顺序执行，同一订单可能有多条）
      for (const r of refundRows) {
        // 收集已成功上传的附件 ID
        const attachmentIds = r.attachments
          .filter((a) => a.fileId)
          .map((a) => a.fileId!);

        const payload: RefundPayload = {
          amount: r.refundAmount!,
          refund_method: r.refundMethod as RefundPayload['refund_method'],
          refund_type: typeMap[r.paymentType] || 'PROGRESS',
          remark: r.remark || undefined,
          attachment_ids: attachmentIds.length > 0 ? attachmentIds : undefined,
          source_deduct_account: paymentMethodToDeductAccount(r.paymentMethod),
        };
        try {
          await submitRefund(r.orderId, payload);
        } catch (err: unknown) {
          const e = err as { data?: { message?: string }; response?: { data?: { message?: string } }; message?: string };
          const msg = e?.data?.message || e?.response?.data?.message || e?.message || '未知错误';
          errors.push(`订单 ${r.orderNo}（${r.paymentType}）: ${msg}`);
        }
      }

      if (errors.length > 0) {
        const successCount = refundRows.length - errors.length;
        message.warning(
          `退款完成：成功 ${successCount} 条，失败 ${errors.length} 条。\n${errors.join('；')}`,
        );
      } else {
        message.success(`退款成功，共 ${refundRows.length} 条`);
      }
      onClose();
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  }, [rows, message, onClose, onSuccess]);

  // ── AG Grid context ─────────────────────────────────────────────

  // TODO: 从租户主数据接口获取币种单位
  const currencyUnit = '元';

  const gridContext = useMemo<GridContext>(
    () => ({
      onFieldChange: handleFieldChange,
      onDelete: handleDelete,
      onAddAttachment: handleAddAttachment,
      onRemoveAttachment: handleRemoveAttachment,
      onOpenAttachmentModal: setAttachmentModalRowKey,
      currencyUnit,
    }),
    [handleFieldChange, handleDelete, handleAddAttachment, handleRemoveAttachment, currencyUnit],
  );

  // ── AG Grid 列定义 ──────────────────────────────────────────────

  const columnDefs = useMemo<ColDef<RefundRow>[]>(
    () => [
      {
        headerName: '序号',
        width: 50,
        pinned: 'left',
        valueGetter: (params) => (params.node?.rowIndex != null ? params.node.rowIndex + 1 : ''),
        suppressMovable: true,
      },
      { field: 'orderNo', headerName: '订单编号', width: 160, pinned: 'left' },
      { field: 'partnerName', headerName: '合作伙伴', width: 120 },
      { field: 'brandName', headerName: '品牌', width: 100 },
      { field: 'statusLabel', headerName: '状态', width: 90 },
      { field: 'deliveryDate', headerName: '交期', width: 100 },
      {
        field: 'dealAmount',
        headerName: '成交金额',
        width: 120,
        cellRenderer: DealAmountCell,
      },
      { field: 'paymentType', headerName: '入账类型', width: 90 },
      {
        field: 'paidAmount',
        headerName: '收款',
        width: 110,
        cellRenderer: PaidAmountCell,
      },
      { field: 'paymentMethodLabel', headerName: '支付方式', width: 100 },
      {
        headerName: '退款方式',
        width: 130,
        headerComponent: RequiredHeader,
        cellRenderer: RefundMethodCell,
      },
      {
        headerName: '退款金额',
        width: 150,
        headerComponent: RequiredHeader,
        cellRenderer: RefundAmountCell,
      },
      {
        headerName: '原因',
        width: 160,
        cellRenderer: RemarkCell,
      },
      {
        headerName: '附件',
        width: 80,
        cellRenderer: AttachmentCell,
      },
      {
        headerName: '操作',
        width: 60,
        pinned: 'right',
        cellRenderer: ActionCell,
        suppressMovable: true,
      },
    ],
    [],
  );

  const defaultColDef = useMemo<ColDef<RefundRow>>(() => ({
    resizable: true,
    sortable: false,
    suppressMovable: true,
  }), []);

  // 行样式：订单分组间添加分隔线
  const getRowStyle = useCallback(
    (params: { data?: RefundRow; node: { rowIndex: number | null } }) => {
      const data = params.data;
      if (!data) return undefined;
      if (data.isFirstInOrder && params.node.rowIndex !== 0) {
        return { borderTop: '2px solid designTokens.borderDefault' };
      }
      return undefined;
    },
    [],
  );

  // ── 汇总信息 ──────────────────────────────────────────────────────

  const summary = useMemo(() => {
    const totalRefund = rows.reduce((sum, r) => sum + (r.refundAmount || 0), 0);
    const orderCount = new Set(rows.map((r) => r.orderId)).size;
    return { totalRefund, orderCount };
  }, [rows]);

  return (
    <>
      <Modal
        title="退款"
        open={open}
        onCancel={onClose}
        onOk={handleConfirm}
        confirmLoading={submitting}
        width={1600}
        okText="确认退款"
        cancelText="关闭"
        okButtonProps={{ danger: true, disabled: loading }}
        destroyOnHidden
      >
        {/* 汇总信息 */}
        {rows.length > 0 && !loading && (
          <div className={styles.flexRow}>
            <span>
              共 <strong>{summary.orderCount}</strong> 个订单，
              <strong>{rows.length}</strong> 条记录
            </span>
            <span>
              退款总额：
              <strong className={styles.support_error}>
                ¥{summary.totalRefund.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
          </div>
        )}

        {loading ? (
          <div className={styles.padded}>
            正在加载入账记录...
          </div>
        ) : rows.length === 0 ? (
          <div className={styles.padded}>
            没有可退款的订单
          </div>
        ) : (
          <div className={styles.styled2}>
            <AgGridCrudPage<RefundRow>
              rowData={rows}
              columnDefs={columnDefs}
              defaultColDef={defaultColDef}
              context={gridContext}
              domLayout="normal"
              suppressCellFocus
              enableCellTextSelection
              ensureDomOrder
              animateRows={false}
              getRowId={(params) => params.data?.key ?? ''}
              getRowStyle={getRowStyle}
              overlayNoRowsTemplate="<span style='color: var(--text-placeholder);'>暂无数据</span>"
              showToolbar={false}
              enableRowSelection={false}
            />
          </div>
        )}
      </Modal>

      {/* ── 附件管理子弹框 ──────────────────────────────────────── */}
      <AttachmentManagerModal
        open={!!attachmentModalRowKey}
        onClose={() => setAttachmentModalRowKey(null)}
        attachments={
          (attachmentModalRowKey
            ? rows.find((r) => r.key === attachmentModalRowKey)?.attachments
            : []) ?? []
        }
        onAdd={(files) => handleAddAttachment(attachmentModalRowKey!, files)}
        onRemove={(uid) => handleRemoveAttachment(attachmentModalRowKey!, uid)}
        onPreview={async (item) => {
          // 已上传的文件：通过 fileId 获取下载链接
          if (item.fileId) {
            try {
              const url = await getFileDownloadUrl(item.fileId);
              window.open(url, '_blank');
            } catch (err) {
              console.error('获取文件下载链接失败:', err);
              message.error('文件预览失败');
            }
            return;
          }
          // 上传中的文件：使用本地 blob URL 预览
          if (!item.file) return;
          const url = URL.createObjectURL(item.file);
          const previewable = item.file.type.startsWith('image/') || item.file.type === 'application/pdf';
          if (previewable) {
            window.open(url, '_blank');
          } else {
            const a = document.createElement('a');
            a.href = url;
            a.download = item.name;
            a.click();
          }
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        }}
      />
    </>
  );
}
