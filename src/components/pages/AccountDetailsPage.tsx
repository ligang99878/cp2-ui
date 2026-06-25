import { Spin, Tag, designTokens, PaneCard, AgGridCrudPage, type AgGridCrudPageProps, type ICellRendererParams } from '@pane/web-core';
import { Descriptions, Empty, Pagination, Tabs } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo } from 'react';

import styles from './AccountDetailsPage.module.css';

import {
  useAccountDetailsQuery,
  usePaymentsListQuery,
  useAccountOperationsQuery,
  type AccountOperation,
} from '@/hooks/useFinanceQueries';


// ── Constants ────────────────────────────────────────────────────────

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'green',
  FROZEN: 'orange',
  CLOSED: 'red',
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: '活跃',
  FROZEN: '冻结',
  CLOSED: '已关闭',
};

const OPERATION_TYPE_LABEL: Record<string, string> = {
  ADJUST: '余额调整',
  CREDIT_REVOKE: '信用扣减',
  REFUND: '退款',
  DEPOSIT: '入账',
  DEBIT: '扣款',
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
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

// ── Helpers ──────────────────────────────────────────────────────────

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function amountColor(amount: number): string {
  if (amount > 0) return designTokens.supportSuccess;
  if (amount < 0) return designTokens.supportError;
  return 'inherit';
}

// ── Types ────────────────────────────────────────────────────────────

interface AccountInfo {
  id: string;
  partnerId: string;
  partnerName: string;
  accountType: string;
  balance: number;
  creditLimit: number | null;
  currency: string;
  status: string;
}

interface PaymentRecord {
  id: string;
  paymentType: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  status: string;
  operatorName?: string;
  createdAt: string;
}

// ── Component ────────────────────────────────────────────────────────

export default function AccountDetailsPage({ id }: { id?: string }) {
  const [activeTab, setActiveTab] = useState('payments');
  const [paymentPage, setPaymentPage] = useState(1);
  const [operationPage, setOperationPage] = useState(1);

  // 账户详情
  const { data: accountData, isLoading: accountLoading } = useAccountDetailsQuery(id);

  // 收付款记录（该账户下）
  const { data: paymentsData, isLoading: paymentsLoading } = usePaymentsListQuery({
    accountId: id,
    page: paymentPage,
    pageSize: 20,
  });

  // 余额变动记录
  const { data: operationsData, isLoading: operationsLoading } = useAccountOperationsQuery(
    id ?? '',
    { page: operationPage, pageSize: 20 },
  );

  // ── Payment columns ──────────────────────────────────────────────
  const paymentColumns: NonNullable<AgGridCrudPageProps<PaymentRecord>['columnDefs']> = useMemo(() => [
    {
      headerName: '单号',
      field: 'id',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (params.value as string | undefined)?.slice(0, 8) ?? '-',
    },
    {
      headerName: '类型',
      field: 'paymentType',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => {
        const type = params.value as string;
        return (
          <Tag color={type === 'RECEIPT' ? 'green' : 'blue'}>
            {type === 'RECEIPT' ? '收款' : '付款'}
          </Tag>
        );
      },
    },
    {
      headerName: '金额',
      field: 'amount',
      width: 120,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams) => formatCurrency(params.value as number),
    },
    {
      headerName: '收付款方式',
      field: 'paymentMethod',
      width: 110,
      cellRenderer: (params: ICellRendererParams) => {
        const method = params.value as string | undefined;
        return method ? PAYMENT_METHOD_LABEL[method] ?? method : '-';
      },
    },
    {
      headerName: '日期',
      field: 'paymentDate',
      width: 110,
      cellRenderer: (params: ICellRendererParams) => {
        const value = params.value as string | undefined;
        return value ? dayjs(value).format('YYYY-MM-DD') : '-';
      },
    },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: (params: ICellRendererParams) => {
        const status = params.value as string;
        const config = PAYMENT_STATUS_CONFIG[status];
        return config
          ? <Tag color={config.color}>{config.label}</Tag>
          : <Tag>{status}</Tag>;
      },
    },
    {
      headerName: '操作人',
      field: 'operatorName',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (params.value as string | undefined) || '-',
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      width: 150,
      cellRenderer: (params: ICellRendererParams) => {
        const value = params.value as string | undefined;
        return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-';
      },
    },
  ], []);
  
  // ── Operation columns ────────────────────────────────────────────
  const operationColumns: NonNullable<AgGridCrudPageProps<AccountOperation>['columnDefs']> = useMemo(() => [
    {
      headerName: '操作类型',
      field: 'operationType',
      width: 110,
      cellRenderer: (params: ICellRendererParams) => {
        const type = params.value as string;
        return OPERATION_TYPE_LABEL[type] ?? type;
      },
    },
    {
      headerName: '金额',
      field: 'amount',
      width: 120,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams) => {
        const amount = params.value as number;
        return (
          <span style={{ color: amountColor(amount), fontWeight: designTokens.fontWeightMedium }}>
            {amount > 0 ? '+' : ''}{formatCurrency(amount)}
          </span>
        );
      },
    },
    {
      headerName: '变动前余额',
      field: 'balanceBefore',
      width: 130,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams) => formatCurrency(params.value as number),
    },
    {
      headerName: '变动后余额',
      field: 'balanceAfter',
      width: 130,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams) => formatCurrency(params.value as number),
    },
    {
      headerName: '备注',
      field: 'remark',
      width: 200,
      tooltipField: 'remark',
      cellRenderer: (params: ICellRendererParams) => (params.value as string | undefined) || '-',
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      width: 150,
      cellRenderer: (params: ICellRendererParams) => {
        const value = params.value as string | undefined;
        return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-';
      },
    },
  ], []);

  // ── Empty state ──────────────────────────────────────────────────
  if (!id) {
    return (
      <div className={styles.flexCenter}>
        <Empty description="请从应收应付页面选择账户查看明细" />
      </div>
    );
  }

  // ── Derived data ─────────────────────────────────────────────────
  const account: AccountInfo | undefined =
    (accountData as { account?: AccountInfo })?.account ??
    (accountData as AccountInfo | undefined);

  const paymentsBody = paymentsData as {
    data?: PaymentRecord[];
    total?: number;
    page?: number;
    pageSize?: number;
  } | undefined;

  // ── Loading state ────────────────────────────────────────────────
  if (accountLoading) {
    return (
      <div className={styles.flexCenter}>
        <Spin size="large" />
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="page-panels-layout">
      {/* 账户信息卡 */}
      {account && (
        <PaneCard size="small" className={styles.mb16}>
          <Descriptions column={5} size="small">
            <Descriptions.Item label="伙伴名称">{account.partnerName}</Descriptions.Item>
            <Descriptions.Item label="账户类型">
              <Tag color={account.accountType === 'RECEIVABLE' ? 'blue' : 'purple'}>
                {account.accountType === 'RECEIVABLE' ? '应收' : '应付'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="当前余额">
              <span className={styles.weightbold}>
                {formatCurrency(account.balance)}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="信用额度">
              {account.creditLimit != null ? formatCurrency(account.creditLimit) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={STATUS_COLOR[account.status] ?? 'default'}>
                {STATUS_LABEL[account.status] ?? account.status}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        </PaneCard>
      )}

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        className={styles.flexCol2}
        items={[
          {
            key: 'payments',
            label: '收付款记录',
            children: (
              <>
                <AgGridCrudPage<PaymentRecord>
                  rowData={paymentsBody?.data ?? []}
                  columnDefs={paymentColumns}
                  loading={paymentsLoading}
                  getRowId={(params) => params.data.id}
                  autoHeight
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
                <Pagination
                  current={paymentsBody?.page ?? paymentPage}
                  pageSize={paymentsBody?.pageSize ?? 20}
                  total={paymentsBody?.total ?? 0}
                  showSizeChanger={false}
                  showTotal={(total) => `共 ${total} 条`}
                  onChange={setPaymentPage}
                  style={{ marginTop: designTokens.spacing03, textAlign: 'right' }}
                />
              </>
            ),
          },
          {
            key: 'operations',
            label: '余额变动记录',
            children: (
              <>
                <AgGridCrudPage<AccountOperation>
                  rowData={operationsData?.data ?? []}
                  columnDefs={operationColumns}
                  loading={operationsLoading}
                  getRowId={(params) => params.data.id}
                  autoHeight
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
                <Pagination
                  current={operationsData?.page ?? operationPage}
                  pageSize={operationsData?.pageSize ?? 20}
                  total={operationsData?.total ?? 0}
                  showSizeChanger={false}
                  showTotal={(total) => `共 ${total} 条`}
                  onChange={setOperationPage}
                  style={{ marginTop: designTokens.spacing03, textAlign: 'right' }}
                />
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
