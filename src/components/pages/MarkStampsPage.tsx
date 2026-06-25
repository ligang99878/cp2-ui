import {
  PlusOutlined,
  EditOutlined,
  CheckCircleOutlined,
  StopOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, type AgGridCrudPageRef } from '@pane/web-core';
import type { ColDef, ICellRendererParams, FilterChangedEvent } from '@pane/web-core';
import { Button, App, Tag, Typography } from 'antd';
import React, { useCallback, useMemo, useRef, useState } from 'react';


import styles from './MarkStampsPage.module.css';
import MarkStampDrawer from './mark-stamp/MarkStampDrawer';
import * as mksStore from './mark-stamp/mark-stamp-mock';
import { OWNERSHIP_OPTIONS } from './mark-stamp/types';
import type { MarkStamp, MarkStampFormValues } from './mark-stamp/types';


const { Text } = Typography;

const TEXT_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const DATE_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };

/** ISO 时间字符串 → YYYY/MM/DD hh:mm:ss */
function fmtDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const OWNERSHIP_MAP = new Map(OWNERSHIP_OPTIONS.map((o) => [o.value, o.label]));

const MarkStampsPage: React.FC = () => {
  const { modal } = App.useApp();

  const gridRef = useRef<AgGridCrudPageRef<MarkStamp>>(null);
  const [data, setData] = useState<MarkStamp[]>(() => mksStore.loadAll());
  const [selected, setSelected] = useState<MarkStamp[]>([]);
  const [drawerState, setDrawerState] = useState<{ open: boolean; mode: 'create' | 'edit'; record: MarkStamp | null }>({
    open: false, mode: 'create', record: null,
  });
  const [filterTags, setFilterTags] = useState<Array<{ fieldName: string; description: string }>>([]);

  const reload = useCallback(() => {
    setData(mksStore.loadAll());
    setSelected([]);
    gridRef.current?.getApi()?.api?.deselectAll();
  }, []);

  // ── 列定义 ──────────────────────────────────────────────────
  const columns = useMemo<ColDef<MarkStamp>[]>(() => [
    { headerName: '序号', width: 70, minWidth: 70, maxWidth: 70, pinned: 'left', sortable: false, filter: false,
      valueGetter: (params) => params.node?.rowIndex != null ? params.node.rowIndex + 1 : '' },
    { headerName: '业务伙伴', field: 'businessPartnerName', width: 140,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => p.value || '-' },
    { headerName: '业务伙伴品牌', field: 'businessPartnerBrandName', width: 160,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => p.value || '-' },
    { headerName: '归属', field: 'ownership', width: 120,
      filter: true,
      valueFormatter: (p) => OWNERSHIP_MAP.get(p.value as MarkStamp['ownership']) ?? String(p.value) },
    { headerName: '系统名称', field: 'systemName', width: 180,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '转换名称', field: 'conversionName', width: 220,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '状态', field: 'isActive', width: 90,
      filter: true,
      cellRenderer: (params: ICellRendererParams<MarkStamp>) => {
        const active = params.value as boolean;
        return <Tag color={active ? 'green' : 'default'}>{active ? '启用' : '停用'}</Tag>;
      },
      valueFormatter: (p) => p.value ? '启用' : '停用' },
    { headerName: '创建人', field: 'createdBy', width: 100,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '创建时间', field: 'createdAt', width: 165,
      filter: 'agDateColumnFilter', filterParams: DATE_FILTER_PARAMS,
      valueFormatter: (p) => fmtDateTime(p.value as string) },
    { headerName: '最后更新人', field: 'updatedBy', width: 110,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    { headerName: '最后更新时间', field: 'updatedAt', width: 165,
      filter: 'agDateColumnFilter', filterParams: DATE_FILTER_PARAMS,
      valueFormatter: (p) => fmtDateTime(p.value as string) },
  ], []);

  // ── 操作 ────────────────────────────────────────────────────
  const handleEnable = useCallback(() => {
    if (selected.length === 0) return;
    mksStore.setActive(selected.map((s) => s.id), true);
    reload();
  }, [selected, reload]);

  const handleDisable = useCallback(() => {
    if (selected.length === 0) return;
    mksStore.setActive(selected.map((s) => s.id), false);
    reload();
  }, [selected, reload]);

  const handleDelete = useCallback(() => {
    if (selected.length === 0) return;
    modal.confirm({
      title: '确认删除',
      content: `确定要删除选中的 ${selected.length} 条标签转换吗？此操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      onOk: () => { mksStore.removeMany(selected.map((s) => s.id)); reload(); },
    });
  }, [selected, reload]);

  const handleDrawerSave = useCallback((values: MarkStampFormValues) => {
    if (drawerState.mode === 'edit' && drawerState.record) {
      mksStore.updateOne(drawerState.record.id, values);
    } else {
      mksStore.insertOne(values);
    }
  }, [drawerState]);

  // ── 筛选 Tag ─────────────────────────────────────────────────
  const handleFilterChanged = useCallback((e: FilterChangedEvent<MarkStamp>) => {
    const model = e.api.getFilterModel();
    const tags: Array<{ fieldName: string; description: string }> = [];
    for (const [field, m] of Object.entries(model)) {
      if (!m) continue;
      const col = columns.find((c) => c.field === field);
      const label = (col?.headerName as string) ?? field;
      const fm = m as Record<string, unknown>;
      if (fm.values && Array.isArray(fm.values)) {
        const vals = fm.values as string[];
        let display: string;
        if (field === 'ownership') {
          display = vals.map((v) => OWNERSHIP_MAP.get(v as MarkStamp['ownership']) ?? v).join('、');
        } else if (field === 'isActive') {
          display = vals.map((v: string) => v === 'true' ? '启用' : '停用').join('、');
        } else {
          display = vals.join('、');
        }
        tags.push({ fieldName: field, description: `${label}: ${display}` });
      } else if (fm.filter != null && fm.filter !== '') {
        const ft = fm.filterType as string ?? fm.type as string;
        if (ft === 'text' && (fm.type as string) !== 'equals') {
          tags.push({ fieldName: field, description: `${label}: 包含 "${fm.filter}"` });
        } else {
          tags.push({ fieldName: field, description: `${label}: ${fm.filter}` });
        }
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

  return (
    <div className="page-panels-layout">
    <PaneCard
      preset="PANEL"
      className={`${styles.flexCol} ${styles.cardWrapper}`}
    >
      <div className={styles.toolbar}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerState({ open: true, mode: 'create', record: null })}>新增</Button>
        <Button icon={<EditOutlined />} disabled={selCount !== 1}
          onClick={() => setDrawerState({ open: true, mode: 'edit', record: selected[0]! })}>编辑</Button>
        <Button icon={<CheckCircleOutlined />} disabled={selCount === 0} onClick={handleEnable}>
          {selCount > 0 ? `启用 (${selCount})` : '启用'}
        </Button>
        <Button icon={<StopOutlined />} disabled={selCount === 0} onClick={handleDisable}>
          {selCount > 0 ? `停用 (${selCount})` : '停用'}
        </Button>
        <Button icon={<DeleteOutlined />} danger disabled={selCount === 0} onClick={handleDelete}>
          {selCount > 0 ? `删除 (${selCount})` : '删除'}
        </Button>
      </div>

      {/* 已生效筛选 Tag */}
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

      <div className={styles.gridContainer}>
        <AgGridCrudPage<MarkStamp>
          ref={gridRef}
          rowData={data}
          columnDefs={columns}
          rowSelection={{ mode: 'multiRow', checkboxes: true, headerCheckbox: true, enableClickSelection: false }}
          selectionColumnDef={{ pinned: 'left' as const, width: 30, maxWidth: 30, suppressMovable: true, lockPosition: true }}
          onSelectionChange={setSelected}
          onFilterChanged={handleFilterChanged}
          pagination={false}
          getRowId={(params) => params.data.id}
          showToolbar={false}
          showFilterTags={false}
          enableRowSelection
        />
      </div>

      <div className={styles.footer}>
        <Text type="secondary">共 {data.length} 条</Text>
      </div>

      <MarkStampDrawer
        open={drawerState.open}
        mode={drawerState.mode}
        record={drawerState.record}
        onClose={() => setDrawerState((s) => ({ ...s, open: false }))}
        onSaved={reload}
        onSave={handleDrawerSave}
      />
    </PaneCard>
    </div>
  );
};

export default MarkStampsPage;
