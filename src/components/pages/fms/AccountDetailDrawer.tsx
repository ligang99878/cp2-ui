import { Space, Tag, useTabStore, designTokens, AgGridCrudPage } from '@pane/web-core';
import { Drawer, Descriptions, Button, Typography } from 'antd';
import dayjs from 'dayjs';
import React, { useMemo, useCallback } from 'react';

import styles from './AccountDetailDrawer.module.css';

import {
  useAccountOperationsQuery,
  type PartnerAccount,
  type AccountOperation,
} from '@/hooks/useFinanceQueries';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

// ── Helpers ───────────────────────────────────────────────────────

/** 格式化金额为 ¥XX,XXX.XX */
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 金额颜色: 正绿负红 */
function amountColor(amount: number): string {
  if (amount > 0) return designTokens.supportSuccess;
  if (amount < 0) return designTokens.supportError;
  return 'inherit';
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  ENABLED: { label: '启用', color: 'green' },
  DISABLED: { label: '停用', color: 'default' },
};

const ACCOUNT_TYPE_MAP: Record<string, string> = {
  CREDIT: '信用金',
  SAVINGS: '储蓄金',
};

const OPERATION_TYPE_MAP: Record<string, string> = {
  ADJUST: '调整',
  CREDIT_REVOKE: '信用扣减',
  REFUND: '退款',
};

// ── Component ─────────────────────────────────────────────────────

interface AccountDetailDrawerProps {
  open: boolean;
  account: PartnerAccount | null;
  onClose: () => void;
  onAdjust: (account: PartnerAccount) => void;
  onCreditRevoke: (account: PartnerAccount) => void;
  onRefund: (account: PartnerAccount) => void;
  onStatusChange: (account: PartnerAccount) => void;
}

const AccountDetailDrawer: React.FC<AccountDetailDrawerProps> = ({
  open,
  account,
  onClose,
  onAdjust,
  onCreditRevoke,
  onRefund,
  onStatusChange,
}) => {
  const openTab = useTabStore((s) => s.openTab);

  // 最近5条操作流水
  const { data: opsData, isLoading: opsLoading } = useAccountOperationsQuery(
    account?.id ?? '',
    { pageSize: 5 },
  );

  const handleViewAllOperations = useCallback(() => {
    if (!account) return;
    openTab({
      key: `fms:operations:${account.id}`,
      label: `流水: ${account.partnerName}`,
      componentKey: 'AccountOperationsPage',
      params: { id: account.id },
    });
  }, [account, openTab]);

  // ── Recent operations columns ───────────────────────────────────
  const opsColumns: ColDef<AccountOperation>[] = useMemo(
    () => [
      {
        headerName: '时间',
        field: 'createdAt',
        width: 160,
        cellRenderer: (params: ICellRendererParams<AccountOperation>) => (params.value ? dayjs(String(params.value)).format('YYYY-MM-DD HH:mm') : '-'),
      },
      {
        headerName: '类型',
        field: 'operationType',
        width: 100,
        cellRenderer: (params: ICellRendererParams<AccountOperation>) => OPERATION_TYPE_MAP[String(params.value ?? '')] ?? String(params.value ?? ''),
      },
      {
        headerName: '金额',
        field: 'amount',
        width: 120,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<AccountOperation>) => {
          const amount = Number(params.value ?? 0);
          return (
            <span style={{ color: amountColor(amount), fontWeight: designTokens.fontWeightMedium }}>
              {formatCurrency(amount)}
            </span>
          );
        },
      },
      {
        headerName: '操作后余额',
        field: 'balanceAfter',
        width: 120,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<AccountOperation>) => formatCurrency(Number(params.value ?? 0)),
      },
    ],
    [],
  );

  const statusInfo = account ? STATUS_MAP[account.status] : null;

  return (
    <Drawer
      title={
        account ? (
          <Space>
            <span>{account.partnerName}</span>
            {statusInfo && <Tag color={statusInfo.color}>{statusInfo.label}</Tag>}
          </Space>
        ) : (
          '账户详情'
        )
      }
      open={open}
      onClose={onClose}
      size={730}
      destroyOnHidden
    >
      {account && (
        <>
          {/* 基本信息 */}
          <Descriptions column={1} bordered size="small" className={styles.mb24}>
            <Descriptions.Item label="账户类型">
              {ACCOUNT_TYPE_MAP[account.accountType] ?? account.accountType}
            </Descriptions.Item>
            <Descriptions.Item label="当前余额">
              <span style={{ color: amountColor(account.balance), fontWeight: designTokens.fontWeightMedium }}>
                {formatCurrency(account.balance)}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="信用额度">
              {account.creditLimit != null ? formatCurrency(account.creditLimit) : '未设置'}
            </Descriptions.Item>
            <Descriptions.Item label="货币">{account.currency ?? 'CNY'}</Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {account.createdAt ? dayjs(account.createdAt).format('YYYY-MM-DD HH:mm:ss') : '-'}
            </Descriptions.Item>
          </Descriptions>

          {/* 操作按钮 */}
          <Space wrap className={styles.mb24}>
            <Button onClick={() => onAdjust(account)}>调整余额</Button>
            <Button onClick={() => onCreditRevoke(account)}>信用扣减</Button>
            <Button onClick={() => onRefund(account)}>退款</Button>
            {account.status !== 'DISABLED' && (
              <Button onClick={() => onStatusChange(account)}>状态管理</Button>
            )}
          </Space>

          {/* 最近流水 */}
          <Typography.Title level={5} className={styles.mb12}>
            最近流水
          </Typography.Title>
          <AgGridCrudPage<AccountOperation>
            rowData={opsData?.data}
            columnDefs={opsColumns}
            getRowId={(params) => String(params.data.id)}
            autoHeight
            loading={opsLoading}
            overlayNoRowsTemplate='暂无流水记录'
            showToolbar={false}
            enableRowSelection={false}
          />
          <div className={styles.styled}>
            <Button type="link" size="small" onClick={handleViewAllOperations}>
              查看全部流水 &rarr;
            </Button>
          </div>
        </>
      )}
    </Drawer>
  );
};

export default AccountDetailDrawer;
