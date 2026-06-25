'use client';

import { CopyOutlined, DeleteOutlined, PaperClipOutlined } from '@ant-design/icons';
import { Space, Modal, AgGridCrudPage } from '@pane/web-core';
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from '@pane-pane-order/shared';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Select, InputNumber, Input, Button, App } from 'antd';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

import AttachmentManagerModal from '../../common/AttachmentManagerModal';

import styles from './PaymentInModal.module.css';

import { fetchOrderPaymentInfo, submitPaymentIn, uploadFile, getFileDownloadUrl } from '@/services/orders';



// Row type for order records in this modal
type OrderRow = { id?: string | number } & Record<string, unknown>;


const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

// ── 类型 ──────────────────────────────────────────────────────────

interface AttachmentInfo {
  uid: string;
  name: string;
  fileId?: string;
  uploading?: boolean;
  file?: File;
}

interface PaymentInModalProps {
  open: boolean;
  records: OrderRow[];
  onClose: () => void;
  onSuccess: () => void;
}

/** 弹框表格行数据 */
interface PaymentRow {
  key: string;
  orderId: string;
  orderNo: string;
  partnerName: string;
  brandName: string;
  status: string;
  statusLabel: string;
  deliveryDate: string;
  dealAmount: number | null;
  deposit: number | null;
  createdBy: string;
  createdAt: string;
  /** 入账类型：DEPOSIT=定金, PROGRESS=进度款（由后台接口返回） */
  paymentType: string;
  paymentMethod: string;
  amount: number | null;
  remark: string;
  attachments: AttachmentInfo[];
  /** 储蓄金可用余额 */
  savingsBalance: number;
  /** 信用金可用余额 */
  creditBalance: number;
  /** 定金可用余额（订单级别） */
  depositBalance: number;
}

/** AG Grid context，用于在 cellRenderer 中回调父组件操作 */
interface GridContext {
  onFieldChange: (key: string, field: 'paymentMethod' | 'amount' | 'remark', value: string | number | null) => void;
  onCopy: (row: PaymentRow) => void;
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
  return `pi_${++keySeq}_${Date.now()}`;
}

function buildRows(records: OrderRow[]): PaymentRow[] {
  return records.map((r) => {
    const orderNo = typeof r.orderNo === 'string' ? r.orderNo : '';
    const partnerName = typeof r.partnerName === 'string' ? r.partnerName : '';
    const brandName = typeof r.partnerBrandName === 'string' ? r.partnerBrandName : '';
    const status = typeof r.status === 'string' ? r.status : '';
    const createdBy = typeof r.createdBy === 'string' ? r.createdBy : '';
    const paymentType = typeof r.paymentType === 'string' ? r.paymentType : '定金';
    const dealAmount = typeof r.dealAmount === 'number' ? r.dealAmount : null;
    const deposit = typeof r.deposit === 'number' ? r.deposit : null;

    return {
      key: nextKey(),
      orderId: String(r.id),
      orderNo,
      partnerName,
      brandName,
      status,
      statusLabel: STATUS_LABEL_MAP.get(status) || status || '',
      deliveryDate: r.deliveryDate != null ? String(r.deliveryDate).slice(0, 10) : '',
      dealAmount,
      deposit,
      createdBy,
      createdAt: r.createdAt != null ? String(r.createdAt).slice(0, 19).replace('T', ' ') : '',
      paymentType,
      paymentMethod: '',
      amount: null,
      remark: '',
      attachments: [],
      savingsBalance: 0,
      creditBalance: 0,
      depositBalance: 0,
    };
  });
}

// ── 校验常量 ──────────────────────────────────────────────────────

/** 支付方式有效枚举值 */
const VALID_PAYMENT_METHODS = new Set(
  PAYMENT_METHOD_OPTIONS.map((opt) => opt.value),
);

/** 金额校验常量 */
const AMOUNT_MIN = 0.01;
const AMOUNT_MAX = 99999999.99;

// ── AG Grid 必填列头组件 ──────────────────────────────────────────

const RequiredHeaderCell = (params: { displayName: string }) => (
  <span>
    <span className={styles.colored}>*</span>
    {params.displayName}
  </span>
);

// ── AG Grid cellRenderer 组件 ─────────────────────────────────────

const PaymentMethodCell = (params: ICellRendererParams<PaymentRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;

  const balanceMap: Record<string, number | undefined> = {
    SAVINGS: data.savingsBalance,
    CREDIT: data.creditBalance,
    DEPOSIT_OFFSET: data.depositBalance,
  };

  const isDepositEntry = data.paymentType === '定金';

  const options = PAYMENT_METHOD_OPTIONS.map((opt) => {
    const balance = balanceMap[opt.value];
    if (balance !== undefined) {
      const isDisabled =
        balance === 0 || (opt.value === 'DEPOSIT_OFFSET' && isDepositEntry);
      return {
        value: opt.value,
        disabled: isDisabled,
        label: (
          <span>
            {opt.label}
            <span className={styles.colored2}>
              (¥{balance.toLocaleString()})
            </span>
          </span>
        ),
      };
    }
    return opt;
  });

  return (
    <Select
      size="small"
      className={styles.w100}
      placeholder="请选择"
      value={data.paymentMethod || undefined}
      options={options}
      onChange={(val) => ctx.onFieldChange(data.key, 'paymentMethod', val)}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

const AmountCell = (params: ICellRendererParams<PaymentRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;
  return (
    <div className={styles.flexAlign}>
      <InputNumber
        size="small"
        className={styles.styled}
        placeholder="请输入"
        min={AMOUNT_MIN}
        max={AMOUNT_MAX}
        precision={2}
        value={data.amount}
        onChange={(val) => ctx.onFieldChange(data.key, 'amount', val)}
        onClick={(e) => e.stopPropagation()}
      />
      <span className={styles.colored3}>{ctx.currencyUnit}</span>
    </div>
  );
};

const RemarkCell = (params: ICellRendererParams<PaymentRow>) => {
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

const AttachmentCell = (params: ICellRendererParams<PaymentRow>) => {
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
      <a onClick={handleClick} className={styles.colored4}>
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
            // 上传后若有文件则自动打开管理弹框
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

const ActionCell = (params: ICellRendererParams<PaymentRow>) => {
  const ctx = params.context as GridContext;
  const data = params.data;
  if (!data) return null;
  return (
    <Space size={4}>
      <Button
        type="link"
        size="small"
        icon={<CopyOutlined />}
        onClick={() => ctx.onCopy(data)}
      />
      <Button
        type="link"
        size="small"
        danger
        icon={<DeleteOutlined />}
        onClick={() => ctx.onDelete(data.key)}
      />
    </Space>
  );
};

// ── 组件 ──────────────────────────────────────────────────────────

 
export default function PaymentInModal({
  open,
  records,
  onClose,
  onSuccess,
}: PaymentInModalProps) {
  const { message } = App.useApp();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [attachmentModalRowKey, setAttachmentModalRowKey] = useState<string | null>(null);

  // 弹框打开/关闭时重置/初始化行（render-time adjustment）
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open && records.length > 0) {
      setRows(buildRows(records));
    } else if (!open) {
      setRows([]);
    }
  }

  // 异步获取每个订单的客户账户信息（从 FMS 系统获取）
  useEffect(() => {
    if (!open || records.length === 0) return;
    const orderIds = [...new Set(records.map((r) => String(r.id)))];
    Promise.allSettled(
      orderIds.map((id) =>
        fetchOrderPaymentInfo(id),
      ),
    ).then((results) => {
      const balanceMap = new Map<string, { savings: number; credit: number; deposit: number; paymentType?: string }>();
      results.forEach((result, idx) => {
        if (result.status === 'fulfilled' && result.value) {
          const d = result.value;
          balanceMap.set(orderIds[idx]!, {
            savings: d.savings_balance ?? 0,
            credit: d.credit_balance ?? 0,
            deposit: d.deposit_balance ?? 0,
            paymentType: d.payment_type,
          });
        }
      });
      if (balanceMap.size > 0) {
        setRows((prev) =>
          prev.map((row) => {
            const info = balanceMap.get(row.orderId);
            if (!info) return row;
            const updatedPaymentType = info.paymentType || row.paymentType;
            // 定金入账时自动填充金额 = 订单定金 - 已收定金（用户可修改）
            let defaultAmount = row.amount;
            if (updatedPaymentType === '定金' && row.amount == null) {
              const remaining = (row.deposit ?? 0) - info.deposit;
              if (remaining > 0) {
                defaultAmount = Number(remaining.toFixed(2));
              }
            }
            return {
              ...row,
              savingsBalance: info.savings,
              creditBalance: info.credit,
              depositBalance: info.deposit,
              paymentType: updatedPaymentType,
              amount: defaultAmount,
            };
          }),
        );
      }
    });
  }, [open, records]);

  // ── 行操作 ──────────────────────────────────────────────────────

  const handleFieldChange = useCallback(
    (key: string, field: 'paymentMethod' | 'amount' | 'remark', value: string | number | null) => {
      setRows((prev) =>
        prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
      );
    },
    [],
  );

  const handleCopy = useCallback((row: PaymentRow) => {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === row.key);
      const copied: PaymentRow = { ...row, key: nextKey(), paymentMethod: '', amount: null };
      const next = [...prev];
      next.splice(idx + 1, 0, copied);
      return next;
    });
  }, []);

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
        const formData = new FormData();
        formData.append('file', att.file!);

        const response = await uploadFile(att.file!);
        return { uid: att.uid, fileId: response };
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

/**
 * 校验单行入账数据
 * @returns 错误信息，若无错误则返回 null
 */
function validatePaymentRow(row: PaymentRow, rowIndex: number): string | null {
  if (!row.paymentMethod) {
    return `第 ${rowIndex + 1} 行请选择支付方式`;
  }
  if (!VALID_PAYMENT_METHODS.has(row.paymentMethod)) {
    return `第 ${rowIndex + 1} 行支付方式无效`;
  }
  if (row.amount == null) {
    return `第 ${rowIndex + 1} 行请输入金额`;
  }
  if (row.amount < AMOUNT_MIN) {
    return `第 ${rowIndex + 1} 行金额不能小于 ${AMOUNT_MIN}`;
  }
  if (row.amount > AMOUNT_MAX) {
    return `第 ${rowIndex + 1} 行金额不能大于 ${AMOUNT_MAX}`;
  }
  return null;
}

// ── 提交 ────────────────────────────────────────────────────────

  const handleConfirm = useCallback(async () => {
    if (rows.length === 0) {
      message.warning('没有可入账的订单');
      return;
    }

    // 逐行校验
    for (let i = 0; i < rows.length; i++) {
      const error = validatePaymentRow(rows[i]!, i);
      if (error) {
        message.warning(error);
        return;
      }
    }

    setSubmitting(true);
    try {
      const results = await Promise.allSettled(
        rows.map((r) => {
          // 收集已成功上传的附件 ID
          const attachmentIds = r.attachments
            .filter((a) => a.fileId)
            .map((a) => a.fileId!);

          return submitPaymentIn(r.orderId, {
            amount: r.amount ?? 0,
            payment_method: r.paymentMethod,
            remark: r.remark || undefined,
            entry_type: r.paymentType === '进度款' ? 'PROGRESS' : 'DEPOSIT',
            attachment_ids: attachmentIds.length > 0 ? attachmentIds : undefined,
          });
        }),
      );

      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;

      if (failed === 0) {
        message.success(`入账成功，共 ${succeeded} 条`);
        onClose();
        onSuccess();
      } else {
        // 提取第一条失败原因用于展示
        const firstError = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
        const errMsg = firstError?.reason?.response?.data?.message || firstError?.reason?.message || '未知错误';
        message.error(`成功 ${succeeded} 条，失败 ${failed} 条：${errMsg}`);
        if (succeeded > 0) onSuccess();
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } }; message?: string };
      message.error(errObj?.response?.data?.message || errObj?.message || '入账失败');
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
      onCopy: handleCopy,
      onDelete: handleDelete,
      onAddAttachment: handleAddAttachment,
      onRemoveAttachment: handleRemoveAttachment,
      onOpenAttachmentModal: setAttachmentModalRowKey,
      currencyUnit,
    }),
    [handleFieldChange, handleCopy, handleDelete, handleAddAttachment, handleRemoveAttachment, currencyUnit],
  );

  // ── AG Grid 列定义 ──────────────────────────────────────────────

  const columnDefs = useMemo<ColDef<PaymentRow>[]>(
    () => [
      {
        headerName: '序号',
        width: 40,
        pinned: 'left',
        valueGetter: (params) => (params.node?.rowIndex != null ? params.node.rowIndex + 1 : ''),
        suppressMovable: true,
      },
      { field: 'orderNo', headerName: '订单编号', width: 140, pinned: 'left' },
      { field: 'partnerName', headerName: '合作伙伴', flex: 1, minWidth: 80 },
      { field: 'brandName', headerName: '品牌', flex: 0.8, minWidth: 60 },
      { field: 'statusLabel', headerName: '状态', flex: 0.8, minWidth: 60 },
      { field: 'deliveryDate', headerName: '交期', flex: 0.8, minWidth: 70 },
      { field: 'dealAmount', headerName: '成交金额', flex: 0.8, minWidth: 70 },
      { field: 'deposit', headerName: '定金', flex: 0.6, minWidth: 50 },
      { field: 'createdBy', headerName: '创建人', flex: 0.6, minWidth: 50 },
      { field: 'createdAt', headerName: '创建时间', flex: 1, minWidth: 100 },
      { field: 'paymentType', headerName: '入账类型', flex: 0.6, minWidth: 60 },
      {
        headerName: '支付方式',
        headerComponent: RequiredHeaderCell,
        width: 180,
        cellRenderer: PaymentMethodCell,
      },
      {
        headerName: '金额',
        headerComponent: RequiredHeaderCell,
        width: 130,
        cellRenderer: AmountCell,
      },
      {
        headerName: '备注',
        width: 140,
        cellRenderer: RemarkCell,
      },
      {
        headerName: '附件',
        width: 100,
        cellRenderer: AttachmentCell,
      },
      {
        headerName: '操作',
        width: 70,
        pinned: 'right',
        cellRenderer: ActionCell,
        suppressMovable: true,
      },
    ],
    [],
  );

  const defaultColDef = useMemo<ColDef<PaymentRow>>(() => ({
    resizable: true,
    sortable: false,
    suppressMovable: true,
  }), []);

  return (
    <>
      <Modal
        title="入账"
        open={open}
        onCancel={onClose}
        onOk={handleConfirm}
        confirmLoading={submitting}
        width={1500}
        okText="确认"
        cancelText="关闭"
        destroyOnHidden
      >
      {rows.length === 0 ? (
        <div className={styles.padded}>
          没有可入账的订单
        </div>
      ) : (
        <div className={styles.styled2}>
          <AgGridCrudPage<PaymentRow>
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
