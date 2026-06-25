import { PaperClipOutlined, DownloadOutlined } from '@ant-design/icons';
import {
  AgGridCrudPage,
  AgGridFilterTags,
  PaneCard,
  designTokens,
  filterModelToTags,
  removeFilterTagFromModel,
  type AgGridCrudPageRef,
  type AgGridFilterModelEntry,
  type ColumnFilterTag,
  type FilterTagField,
} from '@pane/web-core';
import type { ColDef, ICellRendererParams, FilterChangedEvent } from '@pane/web-core';
import { Button, Tag, Typography, theme } from 'antd';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import styles from './AccountOperationsPage.module.css';

import AttachmentManagerModal from '@/components/common/AttachmentManagerModal';
import * as flowMock from '@/mocks/account-flow-mock';
import type { AccountFlow } from '@/mocks/account-flow-mock';
import type { AttachmentInfo } from '@/utils/file-preview';

const { Text } = Typography;

const TEXT_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const NUMBER_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const DATE_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };

/** 格式化金额 */
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 带正负号的金额 */
function formatSignedCurrency(amount: number): string {
  const prefix = amount >= 0 ? '+' : '';
  return `${prefix}¥${Math.abs(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** ISO 时间 → YYYY/MM/DD hh:mm:ss */
function fmtDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// ── 枚举映射 ──────────────────────────────────────────────────────

const ACCOUNT_TYPE_TAG: Record<string, { label: string; color: string }> = {
  CREDIT: { label: '信用金', color: 'orange' },
  SAVINGS: { label: '储蓄金', color: 'blue' },
};

const FLOW_TYPE_TAG: Record<string, { label: string; color: string }> = {
  ORDER: { label: '订单', color: 'orange' },
  ADJUST: { label: '调整', color: 'purple' },
  FREEZE: { label: '冻结', color: 'gold' },
  UNFREEZE: { label: '解冻', color: 'green' },
};

// ── Component ─────────────────────────────────────────────────────

export default function AccountOperationsPage() {
  const { token } = theme.useToken();

  const gridRef = useRef<AgGridCrudPageRef<AccountFlow>>(null);
  const [viewAttState, setViewAttState] = useState<{ open: boolean; items: AttachmentInfo[] }>({ open: false, items: [] });

  // ── Data ───────────────────────────────────────────────────────
  const [rowData] = useState<AccountFlow[]>(() => flowMock.getAll());
  const [filterTags, setFilterTags] = useState<ColumnFilterTag[]>([]);

  // ── Column definitions ────────────────────────────────────────
  const columns = useMemo<ColDef<AccountFlow>[]>(() => [
    { headerName: '序号', width: 70, minWidth: 70, maxWidth: 70, pinned: 'left', sortable: false, filter: false,
      valueGetter: (params) => params.node?.rowIndex != null ? params.node.rowIndex + 1 : '' },
    { headerName: '流水号', field: 'flowNo', width: 160,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '业务伙伴', field: 'partnerName', width: 180,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '账户类型', field: 'accountType', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<AccountFlow>) => {
        const info = ACCOUNT_TYPE_TAG[params.value as string];
        return info ? <Tag color={info.color}>{info.label}</Tag> : '-';
      },
      valueFormatter: (p) => (ACCOUNT_TYPE_TAG[p.value as string]?.label ?? '-') },
    { headerName: '流水类型', field: 'flowType', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<AccountFlow>) => {
        const info = FLOW_TYPE_TAG[params.value as string];
        return info ? <Tag color={info.color}>{info.label}</Tag> : '-';
      },
      valueFormatter: (p) => (FLOW_TYPE_TAG[p.value as string]?.label ?? '-') },
    { headerName: '变动金额', field: 'amount', width: 140, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      cellRenderer: (params: ICellRendererParams<AccountFlow>) => {
        const val = params.value as number;
        const color = val > 0 ? designTokens.supportSuccess : val < 0 ? designTokens.supportError : 'inherit';
        return <span style={{ color, fontWeight: designTokens.fontWeightMedium }}>{formatSignedCurrency(val)}</span>;
      },
      valueFormatter: (p) => formatSignedCurrency(p.value as number) },
    { headerName: '操作前余额', field: 'balanceBefore', width: 130, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number) },
    { headerName: '操作后余额', field: 'balanceAfter', width: 130, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number) },
    { headerName: '操作前冻结', field: 'frozenBefore', width: 120, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number) },
    { headerName: '操作后冻结', field: 'frozenAfter', width: 120, cellStyle: { textAlign: 'right' },
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => formatCurrency(p.value as number) },
    { headerName: '关联订单流水', field: 'linkedOrderFlow', width: 150,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      cellRenderer: (params: ICellRendererParams<AccountFlow>) => {
        const val = params.value as string | null;
        if (!val) return '-';
        return <span className={styles.linkedOrderLink}>{val}</span>;
      },
      valueFormatter: (p) => (p.value as string) || '-' },
    { headerName: '备注', field: 'remark', width: 220,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => (p.value as string) || '-' },
    { headerName: '附件', field: 'attachmentCount', width: 90, cellStyle: { textAlign: 'center' },
      sortable: false,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      cellRenderer: (params: ICellRendererParams<AccountFlow>) => {
        const count = params.value as number;
        if (!count) return '-';
        return (
          <a style={{ color: token.colorPrimary, cursor: 'pointer' }}
            onClick={(e) => {
              e.stopPropagation();
              const flowNo = params.data?.flowNo ?? '';
              const items: AttachmentInfo[] = Array.from({ length: count }, (_, i) => ({
                name: `${flowNo}_附件${i + 1}.pdf`,
                url: '#',
                size: 1024 * (100 + i * 50),
              }));
              setViewAttState({ open: true, items });
            }}
          ><PaperClipOutlined /> {count}</a>
        );
      },
      valueFormatter: (p) => (p.value as number) ? String(p.value) : '-' },
    { headerName: '操作人', field: 'operator', width: 100,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => (p.value as string) || '-' },
    { headerName: '操作时间', field: 'createdAt', width: 165,
      filter: 'agDateColumnFilter', filterParams: DATE_FILTER_PARAMS,
      valueFormatter: (p) => fmtDateTime(p.value as string) },
  ], [token.colorPrimary]);

  const filterTagFields = useMemo<FilterTagField[]>(() => columns.flatMap((column): FilterTagField[] => {
    if (typeof column.field !== 'string') return [];
    const fieldName = column.field;
    const base: FilterTagField = {
      name: fieldName,
      label: column.headerName ?? fieldName,
      type: 'string',
    };
    if (fieldName === 'accountType') {
      return [{
        ...base,
        type: 'enum' as const,
        list: {
          filterOptions: Object.entries(ACCOUNT_TYPE_TAG).map(([value, info]) => ({ value, label: info.label })),
        },
      }];
    }
    if (fieldName === 'flowType') {
      return [{
        ...base,
        type: 'enum' as const,
        list: {
          filterOptions: Object.entries(FLOW_TYPE_TAG).map(([value, info]) => ({ value, label: info.label })),
        },
      }];
    }
    return [base];
  }), [columns]);

  // ── Filter handlers ───────────────────────────────────────────
  const handleFilterChanged = useCallback((e: FilterChangedEvent<AccountFlow>) => {
    const model = e.api.getFilterModel() as Record<string, AgGridFilterModelEntry>;
    setFilterTags(filterModelToTags(model, filterTagFields));
  }, [filterTagFields]);

  const handleRemoveFilter = useCallback((tag: ColumnFilterTag) => {
    const api = gridRef.current?.getApi()?.api;
    if (!api) return;
    const model = api.getFilterModel() as Record<string, AgGridFilterModelEntry>;
    api.setFilterModel(removeFilterTagFromModel(model, tag));
  }, []);

  const handleClearAllFilters = useCallback(() => {
    setFilterTags([]);
    gridRef.current?.getApi()?.api?.setFilterModel(null);
  }, []);

  const handleExport = useCallback(() => {
    const api = gridRef.current?.getApi()?.api;
    if (!api) return;
    api.exportDataAsCsv({ fileName: '账户流水.csv' });
  }, []);

  // ── Render ────────────────────────────────────────────────────
  return (
    <>
    <div className={styles.flexCol}>
      <div className={styles.gridWrapper}>
        <PaneCard
          preset="PANEL"
          className={styles.cardWrapper}
        >
          {/* Toolbar */}
          <div className={styles.toolbar}>
            <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
          </div>

          {/* Filter tags */}
          <AgGridFilterTags
            tags={filterTags}
            onRemove={handleRemoveFilter}
            onClearAll={handleClearAllFilters}
          />

          {/* AG Grid Table */}
          <div className={styles.gridContainer}>
            <AgGridCrudPage<AccountFlow>
              ref={gridRef}
              rowData={rowData}
              columnDefs={columns}
              rowSelection={{ mode: 'multiRow', checkboxes: true, headerCheckbox: true, enableClickSelection: false }}
              selectionColumnDef={{ pinned: 'left' as const, width: 50, maxWidth: 50, suppressMovable: true, lockPosition: true }}
              onFilterChanged={handleFilterChanged}
              pagination={false}
              getRowId={(params: { data: AccountFlow }) => params.data.id}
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
    </div>

    <AttachmentManagerModal
      mode="readonly"
      open={viewAttState.open}
      onClose={() => setViewAttState({ open: false, items: [] })}
      items={viewAttState.items}
    />
    </>
  );
}
