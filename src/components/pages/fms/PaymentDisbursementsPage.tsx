import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Space, Tag, Modal, AgGridCrudPage } from '@pane/web-core';
import { Button, Input, Select, DatePicker, App, Pagination } from 'antd';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import React, { useState, useCallback, useMemo } from 'react';

import CreatePaymentModal from './CreatePaymentModal';
import styles from './PaymentDisbursementsPage.module.css';

import {
  usePaymentsListQuery,
  useConfirmPaymentMutation,
  useCancelPaymentMutation,
} from '@/hooks/useFinanceQueries';


// ── Constants ─────────────────────────────────────────────────────

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: '银行转账',
  CASH: '现金',
  CHECK: '支票',
  ONLINE: '在线支付',
};

const PAYMENT_STATUS_CONFIG: Record<string, { color: string; label: string }> = {
  PENDING: { color: 'gold', label: '待确认' },
  CONFIRMED: { color: 'green', label: '已确认' },
  CANCELLED: { color: 'red', label: '已取消' },
};

const STATUS_OPTIONS = [
  { label: '全部', value: '' },
  { label: '待确认', value: 'PENDING' },
  { label: '已确认', value: 'CONFIRMED' },
  { label: '已取消', value: 'CANCELLED' },
];

// ── Helpers ───────────────────────────────────────────────────────

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('zh-CN');
}

function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return `${d.toLocaleDateString('zh-CN')} ${d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
}

// ── Types ─────────────────────────────────────────────────────────

interface PaymentRecord {
  id: string;
  accountId: string;
  paymentType: string;
  amount: number;
  paymentMethod: string | null;
  referenceNo: string | null;
  paymentDate: string | null;
  status: string;
  remark: string | null;
  cancelReason: string | null;
  operatorId: string | null;
  operatorName: string | null;
  confirmedBy: string | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
  account?: {
    partnerName?: string;
  };
}

// ── Component ─────────────────────────────────────────────────────

 
export default function PaymentDisbursementsPage() {
  const { message } = App.useApp();

  // ── Filter/Pagination state ───────────────────────────────────
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // ── Cancel modal state ──────────────────────────────────────────
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancellingId, setCancellingId] = useState<string>('');
  const [cancelReason, setCancelReason] = useState('');

  // ── Data query ──────────────────────────────────────────────────
  const { data, isLoading } = usePaymentsListQuery({
    page,
    pageSize,
    paymentType: 'DISBURSEMENT',
    status: status || undefined,
    search: search || undefined,
    startDate: dateRange?.[0],
    endDate: dateRange?.[1],
  });

  const confirmPayment = useConfirmPaymentMutation();
  const cancelPayment = useCancelPaymentMutation();

  // ── Handlers ────────────────────────────────────────────────────
  const handleConfirm = useCallback(async (id: string) => {
    try {
      await confirmPayment.mutateAsync({ id });
      message.success('付款已确认');
    } catch (error) {
      if (error instanceof Error) {
        message.error(`确认失败: ${error.message}`);
      }
    }
  }, [confirmPayment, message]);

  const handleOpenCancelModal = useCallback((id: string) => {
    setCancellingId(id);
    setCancelReason('');
    setCancelModalOpen(true);
  }, []);

  const handleCancelPayment = useCallback(async () => {
    try {
      await cancelPayment.mutateAsync({ id: cancellingId, cancelReason: cancelReason || undefined });
      message.success('付款已取消');
      setCancelModalOpen(false);
      setCancelReason('');
    } catch (error) {
      if (error instanceof Error) {
        message.error(`取消失败: ${error.message}`);
      }
    }
  }, [cancelPayment, cancelReason, cancellingId, message]);

  const handlePageChange = useCallback((nextPage: number, nextPageSize: number) => {
    setPage(nextPage);
    setPageSize(nextPageSize);
  }, []);

  const handleSearch = useCallback(() => {
    setPage(1);
  }, []);

  const handleDateRangeChange = useCallback((_: unknown, dateStrings: [string, string]) => {
    const [start, end] = dateStrings;
    setDateRange(start && end ? [start, end] : null);
    setPage(1);
  }, []);

  // ── Columns ─────────────────────────────────────────────────────
  const columnDefs: ColDef<PaymentRecord>[] = useMemo(() => [
    {
      headerName: '付款单号',
      field: 'id',
      width: 100,
      valueFormatter: (p) => (p.value ? String(p.value).slice(0, 8) : ''),
    },
    {
      headerName: '伙伴名称',
      colId: 'partnerName',
      width: 150,
      valueGetter: (p) => p.data?.account?.partnerName || '-',
    },
    {
      headerName: '金额',
      field: 'amount',
      width: 120,
      type: 'rightAligned',
      cellRenderer: (p: ICellRendererParams<PaymentRecord, number>) => (
        <span className={styles.weight500}>
          ¥{Number(p.value ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      headerName: '付款方式',
      field: 'paymentMethod',
      width: 100,
      valueFormatter: (p) => {
        const method = p.value as string | null;
        return method ? (PAYMENT_METHOD_LABELS[method] ?? method) : '-';
      },
    },
    {
      headerName: '付款日期',
      field: 'paymentDate',
      width: 110,
      valueFormatter: (p) => formatDate(p.value as string | null),
    },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: (p: ICellRendererParams<PaymentRecord, string>) => {
        const s = p.value ?? '';
        const config = PAYMENT_STATUS_CONFIG[s];
        return config ? <Tag color={config.color}>{config.label}</Tag> : <Tag>{s}</Tag>;
      },
    },
    {
      headerName: '操作人',
      field: 'operatorName',
      width: 100,
      valueFormatter: (p) => (p.value as string | null) || '-',
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      width: 150,
      valueFormatter: (p) => formatDateTime(p.value as string | null),
    },
    {
      headerName: '操作',
      colId: 'actions',
      width: 140,
      sortable: false,
      cellRenderer: (p: ICellRendererParams<PaymentRecord>) => {
        const record = p.data;
        if (!record) return null;
        if (record.status === 'PENDING') {
          return (
            <Space size="small">
              <Button
                type="link"
                size="small"
                loading={confirmPayment.isPending}
                onClick={() => handleConfirm(record.id)}
              >
                确认
              </Button>
              <Button
                type="link"
                size="small"
                danger
                onClick={() => handleOpenCancelModal(record.id)}
              >
                取消
              </Button>
            </Space>
          );
        }
        return (
          <Button type="link" size="small">
            查看
          </Button>
        );
      },
    },
  ], [confirmPayment.isPending, handleConfirm, handleOpenCancelModal]);

  // ── Extract paginated data ──────────────────────────────────────
  const tableData = (() => {
    if (!data) return { list: [], total: 0 };
    const body = data as Record<string, unknown>;
    const list = Array.isArray(body.data) ? body.data : [];
    const total = (body.total as number) ?? 0;
    return { list, total };
  })();

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className={styles.flexCol}>
      {/* Toolbar */}
      <div className={styles.flexJustify}>
        <Space wrap>
          <Input
            placeholder="搜索单号/伙伴"
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onPressEnter={handleSearch}
            className={styles.w180}
            allowClear
          />
          <Select
            placeholder="状态"
            className={styles.w120}
            value={status}
            onChange={(val) => { setStatus(val); setPage(1); }}
            options={STATUS_OPTIONS}
          />
          <DatePicker.RangePicker
            onChange={handleDateRangeChange}
            placeholder={['开始日期', '结束日期']}
          />
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          新建付款
        </Button>
      </div>

      {/* Grid */}
      <AgGridCrudPage<PaymentRecord>
        rowData={tableData.list as PaymentRecord[]}
        columnDefs={columnDefs}
        loading={isLoading}
        pagination={false}
        getRowId={(params) => params.data.id}
        overlayNoRowsTemplate="<span>暂无付款记录</span>"
        showToolbar={false}
        enableRowSelection={false}
      />
      <div className={styles.paginationWrapper}>
        <Pagination
          current={page}
          pageSize={pageSize}
          total={tableData.total}
          showSizeChanger
          showTotal={(total) => `共 ${total} 条`}
          onChange={handlePageChange}
        />
      </div>

      {/* Create Modal */}
      <CreatePaymentModal
        open={modalOpen}
        paymentType="DISBURSEMENT"
        onClose={() => setModalOpen(false)}
        onSuccess={() => setModalOpen(false)}
      />

      {/* Cancel Reason Modal */}
      <Modal
        title="取消付款"
        open={cancelModalOpen}
        onOk={handleCancelPayment}
        onCancel={() => setCancelModalOpen(false)}
        confirmLoading={cancelPayment.isPending}
        okText="确认取消"
        okButtonProps={{ danger: true }}
      >
        <Input.TextArea
          rows={3}
          placeholder="请输入取消原因（可选）"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          maxLength={500}
          showCount
        />
      </Modal>
    </div>
  );
}
