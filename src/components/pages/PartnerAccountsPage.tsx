import {
  PlusOutlined,
  EditOutlined,
  CheckCircleOutlined,
  StopOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, type AgGridCrudPageRef } from '@pane/web-core';
import type { ColDef, ICellRendererParams, FilterChangedEvent } from '@pane/web-core';
import { Button, Tag, Typography } from 'antd';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import styles from './PartnerAccountsPage.module.css';
import AccountDetailDrawer from './fms/AccountDetailDrawer';
import { AccountStatisticsCards } from './fms/AccountStatisticsCards';
import AdjustBalanceModal from './fms/AdjustBalanceModal';
import CreateAccountModal from './fms/CreateAccountModal';
import CreditRevokeModal from './fms/CreditRevokeModal';
import { ExportButton } from './fms/ExportButton';
import FreezeBalanceModal from './fms/FreezeBalanceModal';
import RefundModal from './fms/RefundModal';
import UpdateStatusModal from './fms/UpdateStatusModal';

import {
  usePartnerAccountsListQuery,
  type PartnerAccount,
} from '@/hooks/useFinanceQueries';

const { Text } = Typography;

const TEXT_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const NUMBER_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const DATE_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };

/** ISO 时间字符串 → YYYY/MM/DD hh:mm:ss */
function fmtDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 格式化金额为 ¥XX,XXX.XX */
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PartnerAccountsPage() {
  const gridRef = useRef<AgGridCrudPageRef<PartnerAccount>>(null);


  // ── Data query ────────────────────────────────────────────────
  const { data } = usePartnerAccountsListQuery();
  const rowData = data?.data ?? [];

  // ── State ─────────────────────────────────────────────────────
  const [selected, setSelected] = useState<PartnerAccount[]>([]);
  const [filterTags, setFilterTags] = useState<Array<{ fieldName: string; description: string }>>([]);
  const [adjustModal, setAdjustModal] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });
  const [creditRevokeModal, setCreditRevokeModal] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });
  const [refundModal, setRefundModal] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [detailDrawer, setDetailDrawer] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });
  const [statusModal, setStatusModal] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });
  const [freezeModal, setFreezeModal] = useState<{ open: boolean; account: PartnerAccount | null }>({ open: false, account: null });

  // ── Column definitions ────────────────────────────────────────
  const columns = useMemo<ColDef<PartnerAccount>[]>(() => [
    { headerName: '序号', width: 70, minWidth: 70, maxWidth: 70, pinned: 'left', sortable: false, filter: false,
      valueGetter: (params) => params.node?.rowIndex != null ? params.node.rowIndex + 1 : '' },
    { headerName: '业务伙伴', field: 'partnerName', width: 180,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '账户类型', field: 'accountType', width: 110,
      filter: true,
      cellRenderer: (params: ICellRendererParams<PartnerAccount>) => {
        const type = params.value as string;
        return <Tag color={type === 'CREDIT' ? 'orange' : 'blue'}>{type === 'CREDIT' ? '信用金' : '储蓄金'}</Tag>;
      },
      valueFormatter: (p) => p.value === 'CREDIT' ? '信用金' : '储蓄金' },
    { headerName: '状态', field: 'status', width: 90,
      filter: true,
      cellRenderer: (params: ICellRendererParams<PartnerAccount>) => {
        const status = params.value as string;
        return <Tag color={status === 'ENABLED' ? 'green' : 'default'}>{status === 'ENABLED' ? '启用' : '停用'}</Tag>;
      },
      valueFormatter: (p) => p.value === 'ENABLED' ? '启用' : '停用' },
    { headerName: '开户额度', field: 'creditLimit', width: 130, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number | null) },
    { headerName: '余额', field: 'balance', width: 130, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number) },
    { headerName: '冻结额度', field: 'frozenAmount', width: 120, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      cellRenderer: (params: ICellRendererParams<PartnerAccount>) => {
        const val = params.value as number | null;
        if (val == null || val === 0) return '-';
        return <span className={styles.dangerText}>{formatCurrency(val)}</span>;
      },
      valueFormatter: (p) => formatCurrency(p.value as number | null) },
    { headerName: '可用余额', field: 'availableBalance', width: 130, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      cellRenderer: (params: ICellRendererParams<PartnerAccount>) => {
        const val = params.value as number | null;
        if (val == null) return '-';
        return <span className={styles.successText}>{formatCurrency(val)}</span>;
      },
      valueFormatter: (p) => formatCurrency(p.value as number | null) },
    { headerName: '创建人', field: 'createdBy', width: 100,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => (p.value as string) || '-' },
    { headerName: '创建时间', field: 'createdAt', width: 165,
      filter: 'agDateColumnFilter', filterParams: DATE_FILTER_PARAMS,
      valueFormatter: (p) => fmtDateTime(p.value as string) },
    { headerName: '最后更新人', field: 'updatedBy', width: 110,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => (p.value as string) || '-' },
    { headerName: '最后更新时间', field: 'updatedAt', width: 165,
      filter: 'agDateColumnFilter', filterParams: DATE_FILTER_PARAMS,
      valueFormatter: (p) => p.value ? fmtDateTime(p.value as string) : '-' },
  ], []);

  // ── Handlers ──────────────────────────────────────────────────
  const reload = useCallback(() => {
    setSelected([]);
    gridRef.current?.getApi()?.api?.deselectAll();
  }, []);

  const handleFilterChanged = useCallback((e: FilterChangedEvent<PartnerAccount>) => {
    const model = e.api.getFilterModel();
    const tags: Array<{ fieldName: string; description: string }> = [];
    for (const [field, m] of Object.entries(model)) {
      if (!m) continue;
      const col = columns.find((c) => c.field === field);
      const label = (col?.headerName as string) ?? field;
      const fm = m as Record<string, unknown>;
      if (fm.values && Array.isArray(fm.values)) {
        const vals = fm.values as string[];
        let display = vals.join('、');
        if (field === 'accountType') {
          display = vals.map((v: string) => v === 'CREDIT' ? '信用金' : '储蓄金').join('、');
        } else if (field === 'status') {
          display = vals.map((v: string) => v === 'ENABLED' ? '启用' : '停用').join('、');
        }
        tags.push({ fieldName: field, description: `${label}: ${display}` });
      } else if (fm.filter != null && fm.filter !== '') {
        tags.push({ fieldName: field, description: `${label}: ${fm.filter}` });
      }
    }
    setFilterTags(tags);
  }, [columns]);

  const handleRemoveFilter = useCallback((fieldName: string) => {
    const api = gridRef.current?.getApi()?.api;
    if (!api) return;
    const model = { ...api.getFilterModel() };
    delete model[fieldName];
    api.setFilterModel(model);
  }, []);

  const handleClearAllFilters = useCallback(() => {
    gridRef.current?.getApi()?.api?.setFilterModel(null);
  }, []);

  const selCount = selected.length;
  /** 选中的全为停用状态才点亮「启用」 */
  const allDisabled = selCount > 0 && selected.every((a) => a.status === 'DISABLED');
  /** 选中的全为启用状态才点亮「停用」 */
  const allEnabled = selCount > 0 && selected.every((a) => a.status === 'ENABLED');

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="page-panels-layout">
      {/* Statistics Cards */}
      <AccountStatisticsCards />

      <div className={styles.gridWrapper}>
        <PaneCard
          preset="PANEL"
          className={styles.cardWrapper}
        >
          {/* Toolbar */}
          <div className={styles.toolbar}>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalOpen(true)}>开户</Button>
            <Button icon={<EditOutlined />} disabled={selCount !== 1}
              onClick={() => selected[0] && setAdjustModal({ open: true, account: selected[0] })}>调整</Button>
            <Button icon={<LockOutlined />} disabled={selCount === 0}
              onClick={() => selected[0] && setFreezeModal({ open: true, account: selected[0] })}>冻结/解冻金额</Button>
            <Button icon={<CheckCircleOutlined />} disabled={!allDisabled}>
              {selCount > 0 ? `启用 (${selCount})` : '启用'}
            </Button>
            <Button icon={<StopOutlined />} disabled={!allEnabled}>
              {selCount > 0 ? `停用 (${selCount})` : '停用'}
            </Button>
            <ExportButton params={{}} />
          </div>

          {/* Filter tags */}
          {filterTags.length > 0 && (
            <div className={styles.filterRow}>
              {filterTags.map((tag) => (
                <Tag key={tag.fieldName} closable color="blue" onClose={() => handleRemoveFilter(tag.fieldName)}>
                  {tag.description}
                </Tag>
              ))}
              {filterTags.length >= 2 && (
                <Tag color="red" className={styles.clearAllTag} onClick={handleClearAllFilters}>清除全部</Tag>
              )}
            </div>
          )}

          {/* AG Grid Table */}
          <div className={styles.gridContainer}>
            <AgGridCrudPage<PartnerAccount>
              ref={gridRef}
              rowData={rowData}
              columnDefs={columns}
              rowSelection={{ mode: 'multiRow', checkboxes: true, headerCheckbox: true, enableClickSelection: false }}
              selectionColumnDef={{ pinned: 'left' as const, width: 50, maxWidth: 50, suppressMovable: true, lockPosition: true }}
              onSelectionChange={setSelected}
              onFilterChanged={handleFilterChanged}
              pagination={false}
              getRowId={(params: { data: PartnerAccount }) => params.data.id}
              showToolbar={false}
              showFilterTags={false}
              enableRowSelection
            />
          </div>

          {/* Bottom stats */}
          <div className={styles.footer}>
            <Text type="secondary">共 {rowData.length} 条</Text>
          </div>
        </PaneCard>
      </div>

      {/* Modals */}
      <AdjustBalanceModal
        open={adjustModal.open}
        account={adjustModal.account}
        onClose={() => setAdjustModal({ open: false, account: null })}
        onSuccess={reload}
      />
      <CreditRevokeModal
        open={creditRevokeModal.open}
        account={creditRevokeModal.account}
        onClose={() => setCreditRevokeModal({ open: false, account: null })}
        onSuccess={reload}
      />
      <RefundModal
        open={refundModal.open}
        account={refundModal.account}
        onClose={() => setRefundModal({ open: false, account: null })}
        onSuccess={reload}
      />
      <CreateAccountModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSaved={reload}
      />
      <AccountDetailDrawer
        open={detailDrawer.open}
        account={detailDrawer.account}
        onClose={() => setDetailDrawer({ open: false, account: null })}
        onAdjust={(acct) => {
          setDetailDrawer({ open: false, account: null });
          setAdjustModal({ open: true, account: acct });
        }}
        onCreditRevoke={(acct) => {
          setDetailDrawer({ open: false, account: null });
          setCreditRevokeModal({ open: true, account: acct });
        }}
        onRefund={(acct) => {
          setDetailDrawer({ open: false, account: null });
          setRefundModal({ open: true, account: acct });
        }}
        onStatusChange={(acct) => {
          setDetailDrawer({ open: false, account: null });
          setStatusModal({ open: true, account: acct });
        }}
      />
      <FreezeBalanceModal
        open={freezeModal.open}
        account={freezeModal.account}
        onClose={() => setFreezeModal({ open: false, account: null })}
        onSuccess={reload}
      />
      <UpdateStatusModal
        open={statusModal.open}
        account={statusModal.account}
        onClose={() => setStatusModal({ open: false, account: null })}
        onSuccess={reload}
      />
    </div>
  );
}
