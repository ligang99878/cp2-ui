import {
  PlusOutlined,
  EditOutlined,
  CheckCircleOutlined,
  StopOutlined,
  DeleteOutlined,
  PaperClipOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, type AgGridCrudPageRef } from '@pane/web-core';
import type { ColDef, ICellRendererParams, FilterChangedEvent } from '@pane/web-core';
import { Button, App, Tag, Typography, theme } from 'antd';
import React, { useCallback, useMemo, useRef, useState } from 'react';


import styles from './StampLibraryPage.module.css';
import StampLibraryDrawer from './stamp-library/StampLibraryDrawer';
import * as slStore from './stamp-library/stamp-library-mock';
import { PRINT_POSITION_OPTIONS, MIRROR_OPTIONS, OWNERSHIP_OPTIONS } from './stamp-library/types';
import type { StampLibrary, StampLibraryFormValues, PrintPosition, MirrorType, OwnershipType } from './stamp-library/types';

import AttachmentManagerModal from '@/components/common/AttachmentManagerModal';
import type { AttachmentInfo } from '@/utils/file-preview';

const { Text } = Typography;

const TEXT_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const DATE_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };
const NUMBER_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };

/** ISO 时间字符串 → YYYY/MM/DD hh:mm:ss */
function fmtDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const POSITION_MAP = new Map(PRINT_POSITION_OPTIONS.map((o) => [o.value, o.label]));
const MIRROR_MAP = new Map(MIRROR_OPTIONS.map((o) => [o.value, o.label]));
const OWNERSHIP_MAP = new Map(OWNERSHIP_OPTIONS.map((o) => [o.value, o.label]));

const StampLibraryPage: React.FC = () => {
  const { modal } = App.useApp();
  const { token } = theme.useToken();

  const gridRef = useRef<AgGridCrudPageRef<StampLibrary>>(null);
  const [data, setData] = useState<StampLibrary[]>(() => slStore.loadAll());
  const [selected, setSelected] = useState<StampLibrary[]>([]);
  const [drawerState, setDrawerState] = useState<{ open: boolean; mode: 'create' | 'edit'; record: StampLibrary | null }>({
    open: false, mode: 'create', record: null,
  });
  const [filterTags, setFilterTags] = useState<Array<{ fieldName: string; description: string }>>([]);
  const [viewAttState, setViewAttState] = useState<{ open: boolean; items: AttachmentInfo[] }>({ open: false, items: [] });

  const reload = useCallback(() => {
    setData(slStore.loadAll());
    setSelected([]);
    gridRef.current?.getApi()?.api?.deselectAll();
  }, []);

  // ── 列定义 ──────────────────────────────────────────────────
  const columns = useMemo<ColDef<StampLibrary>[]>(() => [
    // 序号
    { headerName: '序号', width: 70, minWidth: 70, maxWidth: 70, pinned: 'left',
      sortable: false, filter: false,
      valueGetter: (params) => params.node?.rowIndex != null ? params.node.rowIndex + 1 : '' },
    // 业务伙伴
    { headerName: '业务伙伴', field: 'businessPartnerName', width: 120,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => p.value || '-' },
    // 业务伙伴品牌
    { headerName: '业务伙伴品牌', field: 'businessPartnerBrandName', width: 140,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      valueFormatter: (p) => p.value || '-' },
    // 归属
    { headerName: '归属', field: 'ownership', width: 120,
      filter: true,
      valueFormatter: (p) => OWNERSHIP_MAP.get(p.value as OwnershipType) ?? String(p.value) },
    // 标印编号
    { headerName: '标印编号', field: 'code', width: 140, pinned: 'left',
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      cellStyle: { fontFamily: 'monospace' } },
    // 标印名称
    { headerName: '标印名称', field: 'name', width: 150,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS },
    // 标印宽
    { headerName: '标印宽', field: 'stampWidth', width: 85,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => `${p.value}mm` },
    // 标印高
    { headerName: '标印高', field: 'stampHeight', width: 85,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => `${p.value}mm` },
    // 打印位置
    { headerName: '打印位置', field: 'printPosition', width: 90,
      filter: true,
      valueFormatter: (p) => POSITION_MAP.get(p.value as PrintPosition) ?? String(p.value) },
    // 水平边距
    { headerName: '水平边距', field: 'horizontalMargin', width: 90,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => `${p.value}mm` },
    // 垂直边距
    { headerName: '垂直边距', field: 'verticalMargin', width: 90,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueFormatter: (p) => `${p.value}mm` },
    // 镜向
    { headerName: '镜向', field: 'mirror', width: 110,
      filter: true,
      valueFormatter: (p) => MIRROR_MAP.get(p.value as MirrorType) ?? String(p.value) },
    // 标印码
    { headerName: '标印码', field: 'stampCode', width: 220,
      filter: 'agTextColumnFilter', filterParams: TEXT_FILTER_PARAMS,
      cellStyle: { fontFamily: 'monospace' } },
    // 状态
    { headerName: '状态', field: 'isActive', width: 80,
      filter: true,
      cellRenderer: (params: ICellRendererParams<StampLibrary>) => {
        const active = params.value as boolean;
        return <Tag color={active ? 'green' : 'default'}>{active ? '启用' : '停用'}</Tag>;
      },
      valueFormatter: (p) => p.value ? '启用' : '停用' },
    // 附件
    { headerName: '附件', field: 'attachments', width: 90,
      filter: 'agNumberColumnFilter', filterParams: NUMBER_FILTER_PARAMS,
      valueGetter: (params) => params.data?.attachments?.length ?? 0,
      cellRenderer: (params: ICellRendererParams<StampLibrary>) => {
        const count = params.value as number;
        if (!count) return '-';
        return (
          <a className={styles.attachmentLink} style={{ color: token.colorPrimary }}
            onClick={(e) => {
              e.stopPropagation();
              const items: AttachmentInfo[] = (params.data?.attachments ?? []).map((a) => ({
                name: a.name, url: a.url, size: a.size,
              }));
              setViewAttState({ open: true, items });
            }}
          ><PaperClipOutlined /> {count}</a>
        );
      },
      valueFormatter: (p) => String(p.value ?? 0) },
    // ── 标准尾列 ──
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
  ], [token.colorPrimary]);

  // ── 操作 ────────────────────────────────────────────────────
  const handleEnable = useCallback(() => {
    if (selected.length === 0) return;
    slStore.setActive(selected.map((s) => s.id), true);
    reload();
  }, [selected, reload]);

  const handleDisable = useCallback(() => {
    if (selected.length === 0) return;
    slStore.setActive(selected.map((s) => s.id), false);
    reload();
  }, [selected, reload]);

  const handleDelete = useCallback(() => {
    if (selected.length === 0) return;
    modal.confirm({
      title: '确认删除',
      content: `确定要删除选中的 ${selected.length} 条标印吗？此操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      onOk: () => { slStore.removeMany(selected.map((s) => s.id)); reload(); },
    });
  }, [selected, reload]);

  const handleDrawerSave = useCallback((values: StampLibraryFormValues) => {
    if (drawerState.mode === 'edit' && drawerState.record) {
      slStore.updateOne(drawerState.record.id, values);
    } else {
      slStore.insertOne(values);
    }
  }, [drawerState]);

  // ── 筛选 Tag ─────────────────────────────────────────────────
  const handleFilterChanged = useCallback((e: FilterChangedEvent<StampLibrary>) => {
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
          display = vals.map((v) => OWNERSHIP_MAP.get(v as OwnershipType) ?? v).join('、');
        } else if (field === 'printPosition') {
          display = vals.map((v) => POSITION_MAP.get(v as PrintPosition) ?? v).join('、');
        } else if (field === 'mirror') {
          display = vals.map((v) => MIRROR_MAP.get(v as MirrorType) ?? v).join('、');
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
    <>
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
        <AgGridCrudPage<StampLibrary>
          ref={gridRef}
          rowData={data}
          columnDefs={columns}
          rowSelection={{ mode: 'multiRow', checkboxes: true, headerCheckbox: true, enableClickSelection: false }}
          selectionColumnDef={{ pinned: 'left' as const, width: 50, lockPosition: true }}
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

      <StampLibraryDrawer
        open={drawerState.open}
        mode={drawerState.mode}
        record={drawerState.record}
        onClose={() => setDrawerState((s) => ({ ...s, open: false }))}
        onSaved={reload}
        onSave={handleDrawerSave}
      />
    </PaneCard>
    </div>

    <AttachmentManagerModal
      mode="readonly"
      open={viewAttState.open}
      onClose={() => setViewAttState({ open: false, items: [] })}
      items={viewAttState.items}
    />
    </>
  );
};

export default StampLibraryPage;
