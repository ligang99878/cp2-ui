import type { FieldDef } from '@pane/shared';

import { AG_GRID_LOCALE_ZH, Tag, AgGridCrudPage, filterModelToTags, type AgGridFilterModelEntry, type AgGridCrudPageRef } from '@pane/web-core';
import type { ColDef, ICellRendererParams, ValueFormatterParams, ValueGetterParams, FilterChangedEvent } from '@pane/web-core';
import React, { useCallback, useMemo, useEffect, useRef, useState } from 'react';

import styles from './ProductDetailTable.module.css';
import {
  STATUS_MAP, STATUS_TEXT_COLOR, PROGRESS_STATUSES,
  CARD_STYLE, SECTION_TITLE,
  MIN_GRID_HEIGHT, ACTIONS_PEEK_HEIGHT,
  toNumber,
  type OrderData,
} from './order-detail-constants';

// ============================================================================
// 子组件：产品明细表格（使用 AG Grid）
// ============================================================================

type ItemRecord = Record<string, unknown>;

 
export const ProductDetailTable = ({
  order,
  onSelectionChange,
  scrollContainerRef,
}: {
  order: OrderData;
  onSelectionChange?: (selectedIds: string[]) => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
}) => {
  const items = useMemo(() => (order.items || []) as ItemRecord[], [order.items]);

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const [, setMaxGridHeight] = useState<number>(MIN_GRID_HEIGHT);

  const recalcHeight = useCallback(() => {
    const scrollEl = scrollContainerRef?.current;
    const gridEl = gridContainerRef.current;
    if (!scrollEl || !gridEl) return;
    const scrollRect = scrollEl.getBoundingClientRect();
    const gridRect = gridEl.getBoundingClientRect();
    const gridRelativeTop = gridRect.top - scrollRect.top + scrollEl.scrollTop;
    const available = scrollEl.clientHeight - gridRelativeTop - ACTIONS_PEEK_HEIGHT;
    setMaxGridHeight(Math.max(MIN_GRID_HEIGHT, available));
  }, [scrollContainerRef]);

  useEffect(() => {
    const scrollEl = scrollContainerRef?.current;
    if (!scrollEl) return;
    recalcHeight();
    const ro = new ResizeObserver(() => recalcHeight());
    ro.observe(scrollEl);
    window.addEventListener('resize', recalcHeight);
    return () => { ro.disconnect(); window.removeEventListener('resize', recalcHeight); };
  }, [scrollContainerRef, recalcHeight]);

  // 从所有明细行的 material_ext_fields 中提取扩展字段定义
  const extFieldDefs = useMemo<Array<{ key: string; label: string }>>(() => {
    const keyMap = new Map<string, string>();
    for (const item of items) {
      const raw = item.materialExtFields;
      if (!raw) continue;
      try {
        const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
          for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
            if (keyMap.has(k)) continue;
            if (v && typeof v === 'object' && !Array.isArray(v) && 'label' in (v as Record<string, unknown>)) {
              keyMap.set(k, String((v as Record<string, unknown>).label));
            } else {
              keyMap.set(k, k);
            }
          }
        }
      } catch { /* skip malformed JSON */ }
    }
    return Array.from(keyMap.entries()).map(([key, label]) => ({ key, label }));
  }, [items]);

  // 从所有明细行的 subsystem_set_qty 中动态提取 JSON key
  const subsystemKeys = useMemo<string[]>(() => {
    const keySet = new Set<string>();
    for (const item of items) {
      const raw = item.subsystem_set_qty;
      if (!raw) continue;
      try {
        const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
          for (const k of Object.keys(obj as Record<string, unknown>)) {
            keySet.add(k);
          }
        }
      } catch { /* skip */ }
    }
    return Array.from(keySet);
  }, [items]);

  // 列定义
   
  const columnDefs = useMemo<ColDef<ItemRecord>[]>(() => {
    const fmtCurrency = (v: unknown): string => {
      if (v == null) return '--';
      const num = toNumber(v);
      if (num == null || num === 0) return '--';
      return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const parseExtFields = (raw: unknown): Record<string, unknown> | null => {
      if (!raw) return null;
      try {
        const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
          return obj as Record<string, unknown>;
        }
        return null;
      } catch { return null; }
    };

    const getExtValue = (obj: Record<string, unknown>, key: string): unknown => {
      const v = obj[key];
      if (v && typeof v === 'object' && !Array.isArray(v) && 'value' in (v as Record<string, unknown>)) {
        return (v as Record<string, unknown>).value;
      }
      return v;
    };

    const extCols: ColDef<ItemRecord>[] = extFieldDefs.map(({ key, label }) => ({
      colId: `ext_${key}`,
      headerName: label,
      minWidth: 100,
      flex: 0.8,
      valueGetter: (params: { data?: ItemRecord }) => {
        if (!params.data) return null;
        const obj = parseExtFields(params.data.materialExtFields);
        if (!obj) return null;
        const val = getExtValue(obj, key);
        return val != null && val !== '' ? val : null;
      },
      valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
        const v = params.value;
        return v != null && v !== '' ? String(v) : '--';
      },
    }));

    const SUBSYSTEM_LABEL_MAP: Record<string, string> = {
      PREPARING: '准备生产',
      PRODUCING: '生产中',
      PRODUCED: '生产完成',
      WAREHOUSED: '成品入库',
      PENDING_SORT: '待分拣',
      PENDING_SHIP: '待发货',
      SHIPPED: '已发货',
      RECEIVED: '已收货',
      COMPLETED: '完成',
      VOIDED: '已作废',
    };

    const subsystemCols: ColDef<ItemRecord>[] = subsystemKeys.map((key) => ({
      colId: `subsystem_${key}`,
      headerName: SUBSYSTEM_LABEL_MAP[key] || key,
      width: 80,
      filter: 'agNumberColumnFilter',
      filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
      valueGetter: (params: { data?: ItemRecord }) => {
        if (!params.data) return null;
        const raw = (params.data as Record<string, unknown>).subsystem_set_qty;
        if (!raw) return null;
        try {
          const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (typeof obj === 'object' && obj !== null) {
            return (obj as Record<string, number>)[key] ?? null;
          }
          return null;
        } catch { return null; }
      },
      valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
        const v = params.value;
        return v != null ? String(v) : '--';
      },
    }));

    const cols: ColDef<ItemRecord>[] = [
      {
        headerName: '序号',
        width: 40,
        pinned: 'left',
        lockPinned: true,
        suppressMovable: true,
        resizable: false,
        filter: false,
        valueGetter: (params) => params.node ? params.node.rowIndex! + 1 : null,
      },
      { field: 'materialName', headerName: '物料品名', minWidth: 140, flex: 1.2, pinned: 'left', lockPinned: true, suppressMovable: true },
      { field: 'materialType', headerName: '物料分类', width: 90 },
      { field: 'replenishCount', headerName: '补料次数', width: 80, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true } },
      {
        field: 'status',
        headerName: '行状态',
        width: 120,
        filterValueGetter: (params: { data?: ItemRecord }) => {
          const v = params.data?.status as string;
          if (!v) return '';
          return STATUS_MAP[v]?.label || v;
        },
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const v = params.value as string;
          if (!v) return '--';
          const statusInfo = STATUS_MAP[v] || { label: v, color: 'default' };
          const color = STATUS_TEXT_COLOR[statusInfo.color] || 'inherit';
          const pct = toNumber(params.data?.progressPct);
          const numPct = pct != null ? pct : NaN;
          const showProgress = !isNaN(numPct) && PROGRESS_STATUSES.has(v);
          return (
            <span className={styles.inlineFlex}>
              <span style={{ color }}>{statusInfo.label}</span>
              {showProgress && <span className={styles.colored}>{numPct}%</span>}
            </span>
          );
        },
      },
      {
        field: 'sizeSpec',
        headerName: '尺寸',
        width: 110,
        valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
          const v = params.value;
          if (!v) return '--';
          try {
            const spec = typeof v === 'string' ? JSON.parse(v) : v;
            if (spec && typeof spec === 'object') {
              const w = spec.width ?? spec['宽'];
              const h = spec.height ?? spec['高'];
              return w && h ? `${w} × ${h}` : '--';
            }
            return '--';
          } catch { return '--'; }
        },
      },
      {
        field: 'quantity',
        headerName: '数量',
        width: 80,
        filter: 'agNumberColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        valueGetter: (params: ValueGetterParams<ItemRecord>) => toNumber(params.data?.quantity),
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const val = params.value;
          const unit = (params.data?.quantityUnit as string) || '';
          const num = toNumber(val);
          if (num == null) return '--';
          return <span className={styles.fontVariantNumeric}>{num}{unit ? ' ' + unit : ''}</span>;
        },
      },
      {
        field: 'actualMeasure',
        headerName: '实际计量',
        width: 100,
        filter: 'agNumberColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        valueGetter: (params: ValueGetterParams<ItemRecord>) => toNumber(params.data?.actualMeasure),
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const val = params.value;
          const unit = (params.data?.measureUnit as string) || '';
          const num = toNumber(val);
          if (num == null) return '--';
          return <span className={styles.fontVariantNumeric}>{num.toFixed(2)}{unit ? ' ' + unit : ''}</span>;
        },
      },
      {
        field: 'measure',
        headerName: '计价计量',
        width: 100,
        filter: 'agNumberColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        valueGetter: (params: ValueGetterParams<ItemRecord>) => toNumber(params.data?.measure),
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const val = params.value;
          const unit = (params.data?.measureUnit as string) || '';
          const num = toNumber(val);
          if (num == null) return '--';
          return <span className={styles.fontVariantNumeric}>{num.toFixed(2)}{unit ? ' ' + unit : ''}</span>;
        },
      },
      {
        field: 'weight',
        headerName: '重量',
        width: 90,
        filter: 'agNumberColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        valueGetter: (params: ValueGetterParams<ItemRecord>) => toNumber(params.data?.weight),
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const num = toNumber(params.value);
          const unit = (params.data?.weightUnit as string) || 'kg';
          if (num == null) return '--';
          return <span className={styles.fontVariantNumeric}>{num.toFixed(2)}{unit ? ' ' + unit : ''}</span>;
        },
      },
      ...extCols,
      {
        field: 'craftProcess',
        headerName: '工艺',
        minWidth: 120,
        flex: 0.8,
        valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
          const v = params.value;
          if (!v) return '--';
          try {
            const arr = typeof v === 'string' ? JSON.parse(v) : v;
            if (Array.isArray(arr)) {
              const names = arr.map((item: unknown) => {
                if (typeof item === 'object' && item !== null) {
                  return (item as Record<string, unknown>).craftName || (item as Record<string, unknown>).name || String(item);
                }
                return String(item);
              }).filter(Boolean);
              return names.length > 0 ? names.join(', ') : '--';
            }
            return '--';
          } catch { return '--'; }
        },
      },
      {
        field: 'packageProcess',
        headerName: '包装',
        minWidth: 120,
        flex: 0.8,
        valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
          const v = params.value;
          if (!v) return '--';
          try {
            const arr = typeof v === 'string' ? JSON.parse(v) : v;
            if (Array.isArray(arr)) {
              const names = arr.map((item: unknown) => {
                if (typeof item === 'object' && item !== null) {
                  return (item as Record<string, unknown>).craftName || (item as Record<string, unknown>).name || String(item);
                }
                return String(item);
              }).filter(Boolean);
              return names.length > 0 ? names.join(', ') : '--';
            }
            return '--';
          } catch { return '--'; }
        },
      },
      // 货币字段
      { field: 'materialStdUnitPrice', headerName: '物料标准售价单价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'materialStdPrice', headerName: '物料标准售价', width: 110, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'material_cust_unit_price', headerName: '物料客户售价单价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'material_cust_price', headerName: '物料客户售价', width: 110, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'craftStdPrice', headerName: '工艺标准售价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'craft_cust_price', headerName: '工艺客户售价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'packageStdPrice', headerName: '包装标准售价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'package_cust_price', headerName: '包装客户售价', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'standardPrice', headerName: '标准售价', width: 100, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'customerDiscount', headerName: '客户优惠', width: 100, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'deliveryDiscount', headerName: '交期折减', width: 100, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'voidDiscount', headerName: '作废减免', width: 100, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      {
        field: 'dealAmount',
        headerName: '成交金额',
        width: 120,
        filter: 'agNumberColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        cellRenderer: (params: ICellRendererParams<ItemRecord>) => {
          const num = toNumber(params.value);
          if (num == null || num === 0) return '--';
          return (
            <span className={styles.weight500}>
              ¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          );
        },
      },
      { field: 'material_est_cost', headerName: '物料预估成本', width: 110, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'material_replenish_cost', headerName: '物料补料成本', width: 110, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'craft_est_cost', headerName: '工艺预估成本', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'craft_accident_cost', headerName: '工艺意外成本', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'package_est_cost', headerName: '包装预估成本', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'package_accident_cost', headerName: '包装意外成本', width: 130, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'estimated_cost', headerName: '预估成本', width: 100, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      { field: 'replenish_cost', headerName: '补料/意外成本', width: 110, filter: 'agNumberColumnFilter', filterParams: { buttons: ['apply', 'reset'], closeOnApply: true }, valueFormatter: (p: ValueFormatterParams<ItemRecord>) => fmtCurrency(p.value) },
      {
        field: 'deliveryDate',
        headerName: '交期',
        width: 120,
        filter: 'agDateColumnFilter',
        filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
        valueFormatter: (params: ValueFormatterParams<ItemRecord>) => {
          const v = params.value;
          if (!v) return '--';
          if (typeof v === 'object' && v !== null) {
            if ('format' in v && typeof (v as { format: (f: string) => string }).format === 'function') {
              return (v as { format: (f: string) => string }).format('YYYY-MM-DD');
            }
            if ('toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function') {
              const date = (v as { toDate: () => Date }).toDate();
              return date.toLocaleDateString('zh-CN');
            }
          }
          const date = new Date(v as string);
          if (isNaN(date.getTime())) return '--';
          return date.toLocaleDateString('zh-CN');
        },
      },
      ...subsystemCols,
    ];

    return cols;
  }, [extFieldDefs, subsystemKeys]);

  const defaultColDef = useMemo<ColDef<ItemRecord>>(() => ({
    resizable: true,
    sortable: false,
    suppressMovable: true,
    filter: 'agTextColumnFilter',
    filterParams: { buttons: ['apply', 'reset'], closeOnApply: true },
  }), []);

  const rowSelection = useMemo(() => ({
    mode: 'multiRow' as const,
    checkboxes: true,
    headerCheckbox: true,
  }), []);

  const selectionColumnDef = useMemo(() => ({
    pinned: 'left' as const,
    width: 30,
    maxWidth: 30,
    suppressMovable: true,
    lockPosition: true,
  }), []);

  const handleSelectionChanged = useCallback((event: { api: { getSelectedRows: () => ItemRecord[] } }) => {
    const selected = event.api.getSelectedRows();
    onSelectionChange?.(selected.map((r) => String(r.id ?? '')).filter(Boolean));
  }, [onSelectionChange]);

  // ── 列筛选标签 & 动态行高 ──
  const gridRef = useRef<AgGridCrudPageRef<ItemRecord>>(null);
  const [columnFilterModel, setColumnFilterModel] = useState<Record<string, unknown>>({});
  const [displayedRowCount, setDisplayedRowCount] = useState(items.length);

  const fieldDefsForTags = useMemo(
    () =>
      columnDefs
        .filter((c): c is ColDef<ItemRecord> & { field: string } => !!c.field)
        .map((c) => ({ name: c.field, label: c.headerName || c.field, type: 'string' as const })),
    [columnDefs],
  );

  const handleFilterChanged = useCallback((event: FilterChangedEvent<ItemRecord>) => {
    const model = event.api.getFilterModel();
    setColumnFilterModel(model);
    setDisplayedRowCount(event.api.getDisplayedRowCount());
  }, []);

  const handleRemoveColumnFilter = useCallback((fieldName: string) => {
    const newModel = { ...columnFilterModel };
    delete newModel[fieldName];
    setColumnFilterModel(newModel);
    gridRef.current?.getApi()?.api?.setFilterModel(newModel as Record<string, unknown>);
  }, [columnFilterModel]);

  const handleClearAllColumnFilters = useCallback(() => {
    setColumnFilterModel({});
    gridRef.current?.getApi()?.api?.setFilterModel({});
  }, []);

  const columnFilterTags = useMemo(
    // filterModelToTags 只读 name/label，本处未提供完整 FieldDef，转为 AgGridFilterModelEntry 后断言
    () => filterModelToTags(columnFilterModel as Record<string, AgGridFilterModelEntry>, fieldDefsForTags as FieldDef[]),
    [columnFilterModel, fieldDefsForTags],
  );

  // 内容变化时重新计算高度
  useEffect(() => { recalcHeight(); }, [items.length, columnFilterTags.length, recalcHeight]);

  if (!items || items.length === 0) {
    return (
      <div className={styles.mb16}>
        <div style={CARD_STYLE}>
          <div style={SECTION_TITLE}>明细</div>
          <div className={styles.padded}>暂无明细</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.mb16}>
      <div className={styles.mb162}>
        <div className={styles.flexCenter}>
              <div style={SECTION_TITLE}>明细</div>
            </div>
            {columnFilterTags.length > 0 && (
              <div className={styles.flexRow}>
                {columnFilterTags.map((tag) => (
                  <Tag key={tag.fieldName} closable onClose={() => handleRemoveColumnFilter(tag.fieldName)} color="blue">
                    {tag.description}
                  </Tag>
                ))}
                {columnFilterTags.length >= 2 && (
                  <Tag onClick={handleClearAllColumnFilters} color="red" className={styles.pointerCursor}>
                    清除全部
                  </Tag>
                )}
              </div>
            )}
            <div style={{
              height: Math.max(200, Math.min(
                displayedRowCount * 40 + 40,
                typeof window !== 'undefined' ? Math.floor(window.innerHeight * 0.7) : 600,
              )),
            }}>
              <AgGridCrudPage<ItemRecord>
                ref={gridRef}
                rowData={items}
                columnDefs={columnDefs}
                defaultColDef={defaultColDef}
                rowSelection={rowSelection}
                selectionColumnDef={selectionColumnDef}
                onSelectionChanged={handleSelectionChanged}
                onFilterChanged={handleFilterChanged}
                onRowDataUpdated={(e) => setDisplayedRowCount(e.api.getDisplayedRowCount())}
                localeText={AG_GRID_LOCALE_ZH}
                domLayout="normal"
                suppressCellFocus
                animateRows={false}
                getRowId={(params) => String(params.data?.id ?? '')}
                overlayNoRowsTemplate="<span style='color: var(--text-placeholder);'>暂无数据</span>"
                showToolbar={false}
                showFilterTags={false}
                enableRowSelection
              />
            </div>
      </div>
    </div>
  );
};
