import { ExportOutlined, SearchOutlined } from '@ant-design/icons';
import { Space, Tag, designTokens, PaneCard, AgGridCrudPage, type AgGridCrudPageProps, type ICellRendererParams } from '@pane/web-core';
import { Segmented, Row, Col, Statistic, Input, Button, Pagination } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './ReceivablesPayablesPage.module.css';

import { useReceivableAccountsQuery, usePayableAccountsQuery } from '@/hooks/useFinanceQueries';


// ── Types ─────────────────────────────────────────────────────────

interface AccountWithPending {
  id: string;
  partnerId: string;
  partnerName: string;
  accountType: string;
  balance: number;
  creditLimit: number | null;
  currency: string;
  status: string;
  pendingCount?: number;
  pendingAmount?: number;
}

interface PaginatedResponse {
  data: AccountWithPending[];
  meta: { total: number; page: number; pageSize: number; totalPages: number };
}

type ViewType = 'RECEIVABLE' | 'PAYABLE';

// ── Helpers ───────────────────────────────────────────────────────

/** 格式化金额为 ¥XX,XXX.XX */
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 状态颜色映射 */
function statusColor(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'green';
    case 'FROZEN':
      return 'orange';
    case 'CLOSED':
      return 'red';
    default:
      return 'default';
  }
}

/** 状态标签映射 */
function statusLabel(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return '活跃';
    case 'FROZEN':
      return '冻结';
    case 'CLOSED':
      return '已关闭';
    default:
      return status;
  }
}

// ── Component ─────────────────────────────────────────────────────

 
export default function ReceivablesPayablesPage() {
  const [viewType, setViewType] = useState<ViewType>('RECEIVABLE');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [searchValue, setSearchValue] = useState('');

  // ── Data queries ──────────────────────────────────────────────
  const receivableQuery = useReceivableAccountsQuery({ page, pageSize, search });
  const payableQuery = usePayableAccountsQuery({ page, pageSize, search });
  const currentQuery = viewType === 'RECEIVABLE' ? receivableQuery : payableQuery;

  const responseData = currentQuery.data as PaginatedResponse | undefined;
  const accounts = useMemo(() => responseData?.data ?? [], [responseData?.data]);
  const meta = responseData?.meta;

  // ── Aggregated statistics ─────────────────────────────────────
  const statistics = useMemo(() => {
    const totalAccounts = meta?.total ?? 0;
    const totalBalance = accounts.reduce((sum, a) => sum + (a.balance ?? 0), 0);
    const pendingCount = accounts.reduce((sum, a) => sum + (a.pendingCount ?? 0), 0);
    const pendingAmount = accounts.reduce((sum, a) => sum + (a.pendingAmount ?? 0), 0);
    return { totalAccounts, totalBalance, pendingCount, pendingAmount };
  }, [accounts, meta]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleViewChange = useCallback((value: string | number) => {
    setViewType(value as ViewType);
    setPage(1);
  }, []);

  const handlePageChange = useCallback((nextPage: number, nextPageSize: number) => {
    setPage(nextPage);
    setPageSize(nextPageSize);
  }, []);

  // ── Column definitions ────────────────────────────────────────
  const columns: NonNullable<AgGridCrudPageProps<AccountWithPending>['columnDefs']> = useMemo(
    () => [
      {
        headerName: '伙伴名称',
        field: 'partnerName',
        width: 180,
        tooltipField: 'partnerName',
      },
      {
        headerName: '余额',
        field: 'balance',
        width: 140,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<AccountWithPending>) => (
          <span className={styles.weight500}>{formatCurrency(params.value as number)}</span>
        ),
      },
      {
        headerName: '信用额度',
        field: 'creditLimit',
        width: 130,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<AccountWithPending>) => formatCurrency(params.value as number | null),
      },
      {
        headerName: '状态',
        field: 'status',
        width: 90,
        cellRenderer: (params: ICellRendererParams<AccountWithPending>) => {
          const status = params.value as string;
          return <Tag color={statusColor(status)}>{statusLabel(status)}</Tag>;
        },
      },
      {
        headerName: '待确认金额',
        field: 'pendingAmount',
        width: 140,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<AccountWithPending>) => {
          const value = params.value as number | undefined;
          return value ? formatCurrency(value) : '¥0.00';
        },
      },
      {
        headerName: '操作',
        colId: 'actions',
        width: 180,
        sortable: false,
        filter: false,
        cellRenderer: () => (
          <Space size="small">
            <Button type="link" size="small">
              {viewType === 'RECEIVABLE' ? '收款' : '付款'}
            </Button>
            <Button type="link" size="small">
              查看明细
            </Button>
          </Space>
        ),
      },
    ],
    [viewType],
  );

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className={styles.flexCol}>
      {/* Segmented Toggle */}
      <div className={styles.mb16}>
        <Segmented
          value={viewType}
          onChange={handleViewChange}
          options={[
            { label: '应收', value: 'RECEIVABLE' },
            { label: '应付', value: 'PAYABLE' },
          ]}
        />
      </div>

      {/* Statistics Cards */}
      <Row gutter={16} className={styles.mb16}>
        <Col span={6}>
          <PaneCard size="small">
            <Statistic title="账户数" value={statistics.totalAccounts} />
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard size="small">
            <Statistic
              title="总余额"
              value={formatCurrency(statistics.totalBalance)}
              styles={{ content: { color: viewType === 'RECEIVABLE' ? designTokens.supportSuccess : designTokens.supportError } }}
            />
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard size="small">
            <Statistic title="待确认笔数" value={statistics.pendingCount} />
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard size="small">
            <Statistic
              title="待确认金额"
              value={formatCurrency(statistics.pendingAmount)}
              styles={{ content: { color: designTokens.supportWarning } }}
            />
          </PaneCard>
        </Col>
      </Row>

      {/* Toolbar */}
      <div className={styles.flexJustify}>
        <Input.Search
          placeholder="搜索伙伴名称"
          prefix={<SearchOutlined />}
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          onSearch={handleSearch}
          className={styles.w280}
          allowClear
          enterButton
        />
        <Button icon={<ExportOutlined />}>导出</Button>
      </div>

      {/* Table */}
      <AgGridCrudPage<AccountWithPending>
        rowData={accounts}
        columnDefs={columns}
        loading={currentQuery.isLoading}
        getRowId={(params) => params.data.id}
        autoHeight
        pagination={false}
        showToolbar={false}
        enableRowSelection={false}
      />
      <Pagination
        current={meta?.page ?? page}
        pageSize={meta?.pageSize ?? pageSize}
        total={meta?.total ?? 0}
        showSizeChanger
        showTotal={(total) => `共 ${total} 条`}
        onChange={handlePageChange}
        className={styles.flex1}
        style={{ marginTop: designTokens.spacing03, textAlign: 'right' }}
      />
    </div>
  );
}
