'use client';

import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useContext,
  type ReactNode,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { createPortal } from 'react-dom';
import type { AgGridReact } from 'ag-grid-react';
import type { ColDef, GridApi, GridReadyEvent, SelectionChangedEvent, SortChangedEvent, FilterChangedEvent, ICellRendererParams, BodyScrollEvent } from 'ag-grid-community';
import { Button, Drawer, Form, Popconfirm, App, Segmented, Space, Spin } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { EntityMeta } from '@pane/shared';
import SimpleAgGrid, { type SimpleAgGridProps } from '../components/crud/SimpleAgGrid';
import AgGridFilterTags from '../components/crud/AgGridFilterTags';
import { filterModelToTags, removeFilterTagFromModel } from '../components/crud/ag-grid-filter-utils';
import type { AgGridFilterModelEntry, ColumnFilterTag, FilterTagField } from '../components/crud/ag-grid-filter-utils';
import { useAgGridServerDataSource } from './useAgGridServerDataSource';
import { useColumnStatePersistence } from './useColumnStatePersistence';
import { useSiteConfig } from '../context/SiteConfigContext';
import { ACTION_COL_DEFAULTS } from '../components/crud/ag-grid-helpers';
import { designTokens } from '../styles/design-tokens';
import { AgCrudToolbarPortalContext } from './AgCrudToolbarPortalContext';
import { ColumnVisibilityToggle } from './ColumnVisibilityToggle';
import { metaToAgGridColDefs } from './metaToAgGridColDefs';
import { metaToFormItems } from './metaToFormItems';

type AnyRecord = Record<string, unknown>;

const DEFAULT_CRUD_GRID_ROW_HEIGHT = 36;
const MIN_SCROLL_PAGE_SIZE = 50;
const MAX_SCROLL_PAGE_SIZE = 200;
const PREFETCH_SCREEN_COUNT = 3;
const DEFAULT_VIEWPORT_RESERVED_HEIGHT = 240;
const DEFAULT_FILTER_PARAMS = { buttons: ['reset', 'apply'] as ('reset' | 'apply')[], closeOnApply: true };

type CrudFailureMode = 'create' | 'update';

function readStringMessage(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || !('message' in value)) return undefined;
  const message = value.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

export function getCrudFailureMessage(error: unknown, mode: CrudFailureMode): string {
  const fallback = mode === 'create' ? '创建失败' : '更新失败';
  if (!error || typeof error !== 'object') return fallback;

  if ('data' in error) {
    const dataMessage = readStringMessage(error.data);
    if (dataMessage) return dataMessage;
  }

  if ('response' in error) {
    const response = error.response;
    if (response && typeof response === 'object' && 'data' in response) {
      const responseDataMessage = readStringMessage(response.data);
      if (responseDataMessage) return responseDataMessage;
    }
  }

  const errorMessage = readStringMessage(error);
  return errorMessage ?? fallback;
}

function calculateAdaptivePageSize(
  containerHeight: number | string | undefined,
  rowHeight: number,
): number {
  const normalizedRowHeight = Math.max(rowHeight, 1);
  const availableHeight = typeof containerHeight === 'number'
    ? containerHeight
    : typeof window !== 'undefined'
      ? Math.max(window.innerHeight - DEFAULT_VIEWPORT_RESERVED_HEIGHT, normalizedRowHeight)
      : 720;
  const visibleRows = Math.max(1, Math.floor(availableHeight / normalizedRowHeight));
  const preferredPageSize = visibleRows * PREFETCH_SCREEN_COUNT;
  return Math.min(MAX_SCROLL_PAGE_SIZE, Math.max(MIN_SCROLL_PAGE_SIZE, preferredPageSize));
}

// ── CrudAction（与 ProCrudPage 中定义一致，独立导出以减少跨模块耦合） ──

export interface CrudAction<T = AnyRecord> {
  key: string;
  label: string;
  danger?: boolean;
  scope?: 'both' | 'row' | 'toolbar';
  confirm?: string | ((records: T[]) => string);
  hidden?: (record: T) => boolean;
  onClick?: (records: T[]) => void | Promise<void>;
  type?: 'create' | 'edit' | 'delete';
  buttonType?: 'primary' | 'default' | 'dashed' | 'text' | 'link';
  singleOnly?: boolean;
  /** 当为 true 时，工具栏按钮在所有选中行通过 hidden 检查时才启用 */
  requireAllSelected?: boolean;
  icon?: ReactNode;
}

// ── AgGridCrudPage Props ──────────────────────────────────────────

export interface AgGridCrudPageProps<T = AnyRecord> extends Omit<
  SimpleAgGridProps<T>,
  | 'rowData'
  | 'columnDefs'
  | 'defaultColDef'
  | 'autoHeight'
  | 'containerHeight'
  | 'pagination'
  | 'paginationPageSize'
> {
  // 数据源 — 二选一
  /** REST endpoint，自动处理分页/排序/筛选 */
  apiEndpoint?: string;
  /** 静态数据模式（客户端数据） */
  rowData?: T[];

  // ── meta 驱动模式（可选） ──
  /** 传入 EntityMeta 时，自动驱动列定义/表单/API 端点/CRUD 操作 */
  meta?: EntityMeta;
  /** 列级覆盖：按字段名覆盖或扩展自动生成的 ColDef，false 表示隐藏该列 */
  columnOverrides?: Record<string, Partial<ColDef> | false>;
  /** 表单项级覆盖：按字段名覆盖或隐藏（false=隐藏，ReactNode=自定义渲染） */
  formOverrides?: Record<string, React.ReactNode | false>;

  // 列定义
  columnDefs?: ColDef<T>[];
  defaultColDef?: ColDef<T>;
  /** 追加列（插入在业务列之后、操作列之前） */
  appendColumns?: ColDef<T>[];

  // CRUD 操作
  actions?: CrudAction<T>[] | CrudAction[];
  /** 新建表单内容 */
  createFormItems?: ReactNode;
  /** 编辑表单内容（静态或根据记录动态渲染） */
  editFormItems?: ReactNode | ((record: T) => ReactNode);
  /** 新建时表单默认值 */
  defaultCreateValues?: Record<string, unknown>;

  // 布局
  autoHeight?: boolean;
  containerHeight?: number | string;
  /** 是否启用分页，默认 false；全站默认滚动浏览全部数据，特殊页面可显式开启 */
  pagination?: boolean;
  /** 分页条数，默认使用 meta.defaultPageSize 或 20 */
  paginationPageSize?: number;
  headerTitle?: ReactNode;
  extraToolbar?: ReactNode;
  headerExtra?: ReactNode;
  /** 是否渲染内置工具栏，默认 true；已有业务工具栏的嵌入表格可关闭 */
  showToolbar?: boolean;
  /** 是否显示当前列筛选条件标签，默认 true；特殊表格可显式关闭 */
  showFilterTags?: boolean;
  /**
   * 紧凑工具栏（compact toolbar）模式：开启后
   * - 不再单独占一行渲染 headerExtra
   * - 将左侧按钮组（leftButtons）与右侧工具按钮组（rightButtons）合并为同一行，统一左对齐
   * - headerExtra 内联追加到该行最右侧（紧跟在按钮之后）
   * 默认 false，保留原有「左右分布 + headerExtra 单独行」行为，不影响其他页面。
   */
  compactToolbar?: boolean;

  // 附加功能
  statusTabs?: {
    items: { key: string; label: string }[];
    activeKey: string;
    onChange: (key: string) => void;
  };
  viewSwitcher?: {
    options: (string | { label: string; value: string })[];
    value: string;
    onChange: (value: string) => void;
  };

  // 事件
  onRowClick?: (record: T) => void;
  onSelectionChange?: (rows: T[]) => void;
  onDataLoaded?: (items: T[]) => void;
  onCreateSuccess?: (record: T) => void;

  // 行为控制
  canDelete?: (record: T) => boolean;
  showRowIndex?: boolean;
  createTitle?: string;
  /** 递增时自动打开新建弹窗 */
  createTrigger?: number;
  /** 是否启用行选择 checkbox，默认 true */
  enableRowSelection?: boolean;

  // 额外查询参数（传入 useAgGridServerDataSource）
  extraSearchParams?: Record<string, unknown>;

  /**
   * 列状态持久化 key（localStorage 中的唯一标识符）。
   * 传入后，列的顺序、宽度、固定状态、显隐状态会在用户操作后自动保存，
   * 刷新页面时自动恢复。
   * 不传时功能不启用，不影响现有表格行为。
   *
   * 建议使用语义化的全局唯一名称，如 `'material-list'`、`'order-items'`。
   */
  persistColumnStateKey?: string;
}

// ── 暴露给父组件的 ref 方法 ──

export interface AgGridCrudPageRef<T = AnyRecord> {
  /** 刷新数据 */
  refresh: () => void;
  /** 获取 AG Grid API 实例 */
  getApi: () => AgGridReact<T> | null;
  /** 打开编辑弹窗（传入记录） */
  edit: (record: T) => void;
}

// ── 行号列定义 ──

const ROW_INDEX_COL_DEF: ColDef = {
  headerName: '#',
  valueGetter: 'node.rowIndex + 1',
  width: 60,
  sortable: false,
  resizable: false,
  filter: false,
  suppressMovable: true,
  pinned: 'left',
  lockPosition: true,
};

// ── 操作列 cellRenderer（React 组件） ──

interface ActionCellProps<T> {
  data: T | undefined;
  actions: CrudAction<T>[];
  canDelete: ((record: T) => boolean) | undefined;
  onEdit: (record: T) => void;
  onDelete: (record: T) => void;
  onAction: (action: CrudAction<T>, record: T) => void;
}

function ActionCell<T>({
  data,
  actions,
  canDelete,
  onEdit,
  onDelete,
  onAction,
}: ActionCellProps<T>) {
  if (!data) return null;

  const rowActions = actions.filter(
    (a) => (a.scope === 'row' || a.scope === 'both' || !a.scope),
  );

  return (
    <Space size={4} style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
      {rowActions.map((action) => {
        if (action.hidden?.(data)) return null;

        const isEdit = action.type === 'edit';
        const isDelete = action.type === 'delete';

        if (isDelete) {
          const canDeleteRecord = canDelete ? canDelete(data) : true;
          if (!canDeleteRecord) return null;

          const confirmText =
            typeof action.confirm === 'function'
              ? action.confirm([data])
              : action.confirm || '确认删除？';

          return (
            <Popconfirm
              key={action.key}
              title={confirmText}
              onConfirm={() => onDelete(data)}
            >
              <Button type="link" danger size="small" icon={action.icon ?? <DeleteOutlined />}>
                {action.label}
              </Button>
            </Popconfirm>
          );
        }

        if (isEdit) {
          return (
            <Button
              key={action.key}
              type="link"
              size="small"
              icon={action.icon ?? <EditOutlined />}
              onClick={() => onEdit(data)}
            >
              {action.label}
            </Button>
          );
        }

        // 自定义行操作
        return (
          <Button
            key={action.key}
            type="link"
            size="small"
            danger={action.danger}
            icon={action.icon}
            onClick={() => onAction(action, data)}
          >
            {action.label}
          </Button>
        );
      })}
    </Space>
  );
}

// ── 主组件 ─────────────────────────────────────────────────────────

function AgGridCrudPageInner<T = AnyRecord>(
  props: AgGridCrudPageProps<T>,
  ref: React.ForwardedRef<AgGridCrudPageRef<T>>,
) {
  const {
    meta,
    columnOverrides,
    formOverrides,
    apiEndpoint: apiEndpointProp,
    rowData: staticRowData,
    columnDefs: columnDefsProp,
    defaultColDef,
    appendColumns,
    actions: actionsProp = [],
    createFormItems: createFormItemsProp,
    editFormItems: editFormItemsProp,
    defaultCreateValues,
    autoHeight,
    containerHeight,
    pagination = false,
    paginationPageSize,
    headerTitle,
    extraToolbar,
    headerExtra,
    showToolbar = true,
    showFilterTags = true,
    compactToolbar,
    statusTabs,
    viewSwitcher,
    onRowClick,
    onSelectionChange,
    onDataLoaded,
    onCreateSuccess,
    onGridReady: onGridReadyProp,
    onSelectionChanged: onGridSelectionChanged,
    onSortChanged: onGridSortChanged,
    onFilterChanged: onGridFilterChanged,
    onBodyScroll: onGridBodyScroll,
    onRowClicked: onGridRowClicked,
    rowSelection: rowSelectionProp,
    canDelete,
    showRowIndex,
    createTitle,
    createTrigger,
    enableRowSelection = true,
    extraSearchParams,
    persistColumnStateKey,
    ...gridProps
  } = props;

  // ── meta 驱动模式解析 ──
  const isMetaMode = !!meta;

  // 外部显式传 apiEndpoint（含 undefined）时优先；否则 meta 模式下取 meta.apiEndpoint
  const resolvedApiEndpoint = 'apiEndpoint' in props
    ? apiEndpointProp
    : isMetaMode ? meta!.apiEndpoint : apiEndpointProp;

  const resolvedColumnDefs = useMemo<ColDef<T>[]>(() => {
    if (isMetaMode && meta) {
      return metaToAgGridColDefs(meta, { columnOverrides }) as ColDef<T>[];
    }
    return columnDefsProp ?? [];
  }, [isMetaMode, meta, columnOverrides, columnDefsProp]);

  const filterTagFields = useMemo<FilterTagField[]>(() => {
    if (isMetaMode && meta) return meta.fields;

    return resolvedColumnDefs.flatMap((column) => {
      if (typeof column.field !== 'string') return [];
      return [{
        name: column.field,
        label: column.headerName ?? column.field,
        type: 'string' as const,
      }];
    });
  }, [isMetaMode, meta, resolvedColumnDefs]);

  const resolvedCreateFormItems = useMemo<ReactNode>(() => {
    if (isMetaMode && meta && !createFormItemsProp) {
      return metaToFormItems(meta, { mode: 'create', formOverrides });
    }
    return createFormItemsProp ?? null;
  }, [isMetaMode, meta, formOverrides, createFormItemsProp]);

  const resolvedEditFormItems = useMemo<
    ReactNode | ((record: T) => ReactNode) | undefined
  >(() => {
    if (isMetaMode && meta && !editFormItemsProp) {
      return metaToFormItems(meta, { mode: 'edit', formOverrides });
    }
    return editFormItemsProp;
  }, [isMetaMode, meta, formOverrides, editFormItemsProp]);

  // Actions 自动推导（仅 meta 模式 + 未手动传 actions 时）
  const resolvedActions = useMemo<CrudAction<T>[]>(() => {
    if (actionsProp.length > 0) return actionsProp as CrudAction<T>[];
    if (!isMetaMode || !meta) return [];
    const features = meta.features;
    const autoActions: CrudAction<T>[] = [];
    if (features?.create !== false) {
      autoActions.push({ key: 'create', label: '新建', type: 'create', scope: 'toolbar' });
    }
    if (features?.edit !== false) {
      autoActions.push({ key: 'edit', label: '编辑', type: 'edit', scope: 'row' });
    }
    if (features?.delete !== false) {
      autoActions.push({ key: 'delete', label: '删除', type: 'delete', scope: 'both', confirm: '确认删除？' });
    }
    return autoActions;
  }, [actionsProp, isMetaMode, meta]);

  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const gridRef = useRef<AgGridReact<T>>(null);
  const [form] = Form.useForm();

  // ── 列状态持久化（persistColumnStateKey 不传时为 no-op） ──
  const colPersist = useColumnStatePersistence({ persistColumnStateKey });

  // ── 选中行状态 ──
  const [selectedRows, setSelectedRows] = useState<T[]>([]);

  // ── GridApi（onGridReady 回调中获取，用于列显隐切换组件） ──
  const [gridApi, setGridApi] = useState<GridApi<T> | null>(null);

  // ── 列状态恢复：gridApi 就绪后延迟执行，绕开 SimpleAgGrid 主题初始化竞态 ──
  const { onGridReady } = colPersist;
  useEffect(() => {
    if (!gridApi || !persistColumnStateKey) return;
    onGridReady(gridApi as GridApi);
  }, [gridApi, persistColumnStateKey, onGridReady]);

  // ── 列筛选标签状态 ──
  const [filterTags, setFilterTags] = useState<ColumnFilterTag[]>([]);

  // ── Modal 状态 ──
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingRecord, setEditingRecord] = useState<T | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const effectiveRowHeight = typeof gridProps.rowHeight === 'number'
    ? gridProps.rowHeight
    : DEFAULT_CRUD_GRID_ROW_HEIGHT;
  const getAdaptivePageSize = useCallback(
    () => calculateAdaptivePageSize(containerHeight, effectiveRowHeight),
    [containerHeight, effectiveRowHeight],
  );
  const [adaptivePageSize, setAdaptivePageSize] = useState(getAdaptivePageSize);
  useEffect(() => {
    const updatePageSize = () => setAdaptivePageSize(getAdaptivePageSize());
    updatePageSize();
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('resize', updatePageSize);
    return () => window.removeEventListener('resize', updatePageSize);
  }, [getAdaptivePageSize]);

  const resolvedPageSize = paginationPageSize
    ?? (pagination ? meta?.defaultPageSize ?? 20 : adaptivePageSize);

  // ── 服务端数据源（仅 apiEndpoint 模式） ──
  const serverDataSource = useAgGridServerDataSource<T>({
    apiEndpoint: resolvedApiEndpoint ?? '',
    extraParams: extraSearchParams,
    pageSize: resolvedPageSize,
    mode: pagination ? 'paged' : 'append',
  });

  // 使用服务端数据还是静态数据
  const isServerMode = !!resolvedApiEndpoint;
  const rowData = isServerMode ? serverDataSource.rowData : staticRowData ?? [];
  const loading = isServerMode ? serverDataSource.loading : false;
  const total = isServerMode ? serverDataSource.total : (staticRowData?.length ?? 0);
  const loadedCount = isServerMode ? serverDataSource.loadedCount : rowData.length;

  // fill 模式：未指定 autoHeight / containerHeight 时，表格撑满父容器剩余高度
  const isFillMode = !autoHeight && containerHeight == null;

  // ── onDataLoaded 回调 ──
  const prevRowDataRef = useRef<T[]>(rowData);
  useEffect(() => {
    if (onDataLoaded && rowData !== prevRowDataRef.current && rowData.length > 0) {
      prevRowDataRef.current = rowData;
      onDataLoaded(rowData);
    }
  }, [rowData, onDataLoaded]);

  // ── createTrigger ──
  useEffect(() => {
    if (createTrigger !== undefined && createTrigger > 0) {
      setEditingRecord(null);
      setModalMode('create');
      form.resetFields();
      if (defaultCreateValues) {
        form.setFieldsValue(defaultCreateValues);
      }
      setModalOpen(true);
    }
  }, [createTrigger, form, defaultCreateValues]);

  // ── CRUD 操作 ───

  const handleCreate = useCallback(() => {
    setEditingRecord(null);
    setModalMode('create');
    form.resetFields();
    if (defaultCreateValues) {
      form.setFieldsValue(defaultCreateValues);
    }
    setModalOpen(true);
  }, [form, defaultCreateValues]);

  const handleEdit = useCallback(
    (record: T) => {
      setEditingRecord(record);
      setModalMode('edit');
      form.resetFields();
      // 将记录值填入表单
      form.setFieldsValue(record as Record<string, unknown>);
      setModalOpen(true);
    },
    [form],
  );

  const handleDelete = useCallback(
    async (record: T) => {
      if (!resolvedApiEndpoint) return;
      try {
        const id = (record as AnyRecord).id;
        if (!id) return;
        await apiClient.delete(`${resolvedApiEndpoint}/${String(id)}`);
        message.success('删除成功');
        if (isServerMode) {
          serverDataSource.refresh();
        }
      } catch {
        message.error('删除失败');
      }
    },
    [resolvedApiEndpoint, apiClient, message, isServerMode, serverDataSource],
  );

  const handleBatchDelete = useCallback(async () => {
    if (!resolvedApiEndpoint || selectedRows.length === 0) return;
    try {
      const ids = selectedRows.map((r) => String((r as AnyRecord).id));
      await apiClient.post(`${resolvedApiEndpoint}/batch-delete`, { ids });
      message.success(`已删除 ${ids.length} 条记录`);
      setSelectedRows([]);
      if (isServerMode) {
        serverDataSource.refresh();
      }
    } catch {
      message.error('批量删除失败');
    }
  }, [resolvedApiEndpoint, apiClient, message, selectedRows, isServerMode, serverDataSource]);

  const handleRefresh = useCallback(() => {
    if (isServerMode) {
      serverDataSource.refresh();
    } else {
      // 客户端模式：强制刷新 grid
      gridRef.current?.api?.refreshCells({ force: true });
    }
  }, [isServerMode, serverDataSource]);

  // ─ 暴露 ref 方法 ──
  useImperativeHandle(ref, () => ({
    refresh: handleRefresh,
    getApi: () => gridRef.current as AgGridReact<T> | null,
    edit: handleEdit,
  }), [handleRefresh, handleEdit]);

  const handleModalOk = useCallback(async () => {
    try {
      const values = await form.validateFields();
      setModalLoading(true);

      if (modalMode === 'create') {
        if (resolvedApiEndpoint) {
          const payload = { ...defaultCreateValues, ...values };
          const result = await apiClient.post(resolvedApiEndpoint, payload);
          message.success('创建成功');
          onCreateSuccess?.(result.data as T);
        }
      } else if (editingRecord && resolvedApiEndpoint) {
        const id = String((editingRecord as AnyRecord).id);
        await apiClient.patch(`${resolvedApiEndpoint}/${id}`, values);
        message.success('更新成功');
      }

      setModalOpen(false);
      setEditingRecord(null);
      form.resetFields();
      if (isServerMode) {
        serverDataSource.refresh();
      }
    } catch (err) {
      // validateFields 失败时 err 为表单验证错误，不需要额外处理
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return; // 表单校验失败，antd Form 自动提示
      }
      message.error(getCrudFailureMessage(err, modalMode === 'create' ? 'create' : 'update'));
    } finally {
      setModalLoading(false);
    }
  }, [form, modalMode, editingRecord, resolvedApiEndpoint, apiClient, message, defaultCreateValues, onCreateSuccess, isServerMode, serverDataSource]);

  const handleModalCancel = useCallback(() => {
    setModalOpen(false);
    setEditingRecord(null);
    form.resetFields();
  }, [form]);

  // ── AG Grid 事件 ──

  const handleSelectionChanged = useCallback(
    (event: SelectionChangedEvent<T>) => {
      const rows = event.api.getSelectedRows();
      setSelectedRows(rows);
      onSelectionChange?.(rows);
      onGridSelectionChanged?.(event);
    },
    [onSelectionChange, onGridSelectionChanged],
  );

  const handleSortChanged = useCallback(
    (event: SortChangedEvent) => {
      if (isServerMode) {
        const sortModel = event.api.getColumnState().filter(
          (col) => col.sort !== null && col.sort !== undefined,
        ).map((col) => ({
          colId: col.colId,
          sort: col.sort as 'asc' | 'desc',
        }));
        serverDataSource.onSortChanged(sortModel);
      }
      onGridSortChanged?.(event);
    },
    [isServerMode, serverDataSource, onGridSortChanged],
  );

  const handleFilterChanged = useCallback(
    (event: FilterChangedEvent) => {
      const filterModel = event.api.getFilterModel() as Record<string, AgGridFilterModelEntry>;
      if (showFilterTags) {
        setFilterTags(filterModelToTags(filterModel, filterTagFields));
      }
      if (isServerMode) {
        serverDataSource.onFilterChanged(filterModel);
      }
      onGridFilterChanged?.(event);
    },
    [showFilterTags, filterTagFields, isServerMode, serverDataSource, onGridFilterChanged],
  );

  const handleRemoveFilterTag = useCallback((tag: ColumnFilterTag) => {
    const api = gridRef.current?.api;
    if (!api) return;
    const filterModel = api.getFilterModel() as Record<string, AgGridFilterModelEntry>;
    api.setFilterModel(removeFilterTagFromModel(filterModel, tag));
  }, []);

  const handleClearAllFilterTags = useCallback(() => {
    setFilterTags([]);
    gridRef.current?.api?.setFilterModel(null);
  }, []);

  const handleBodyScroll = useCallback(
    (event: BodyScrollEvent<T>) => {
      if (isServerMode && !pagination) {
        const displayedRowCount = event.api.getDisplayedRowCount();
        const lastDisplayedRowIndex = event.api.getLastDisplayedRowIndex();
        const prefetchThreshold = Math.max(10, Math.ceil(resolvedPageSize / PREFETCH_SCREEN_COUNT));
        if (
          displayedRowCount > 0
          && displayedRowCount - lastDisplayedRowIndex <= prefetchThreshold
        ) {
          serverDataSource.loadNextPage();
        }
      }
      onGridBodyScroll?.(event);
    },
    [isServerMode, pagination, resolvedPageSize, serverDataSource, onGridBodyScroll],
  );

  // ── 列定义（合并 checkbox 列 + 行号列 + 操作列） ──

  const mergedColumnDefs = useMemo(() => {
    const cols: ColDef<T>[] = [];

    // 行选择 checkbox 列（最前）
    if (enableRowSelection !== false) {
      const checkboxColDef: ColDef<T> = {
        headerCheckboxSelection: true,
        checkboxSelection: true,
        width: 48,
        minWidth: 48,
        maxWidth: 48,
        pinned: 'left',
        lockVisible: true,
        lockPosition: 'left',
        suppressHeaderMenuButton: true,
        sortable: false,
        filter: false,
        resizable: false,
      };
      cols.push(checkboxColDef);
    }

    // 行号列
    if (showRowIndex) {
      cols.push(ROW_INDEX_COL_DEF as ColDef<T>);
    }

    // 用户定义的列
    cols.push(...resolvedColumnDefs);

    // 追加列（在业务列之后、操作列之前）
    if (appendColumns && appendColumns.length > 0) {
      cols.push(...appendColumns);
    }

    // 操作列（如果有行级操作）
    const rowActions = resolvedActions.filter(
      (a) => (a.scope === 'row' || a.scope === 'both' || !a.scope) && !a.hidden,
    );
    if (rowActions.length > 0) {
      cols.push({
        ...ACTION_COL_DEFAULTS,
        headerName: '操作',
        width: 120,
        cellRenderer: (params: ICellRendererParams<T>) => (
          <ActionCell<T>
            data={params.data}
            actions={resolvedActions}
            canDelete={canDelete}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onAction={(action, record) => action.onClick?.([record])}
          />
        ),
      } as ColDef<T>);
    }

    return cols;
  }, [resolvedColumnDefs, resolvedActions, showRowIndex, canDelete, handleEdit, handleDelete, enableRowSelection, appendColumns]);

  // ── 默认列定义 ──
  const mergedDefaultColDef = useMemo<ColDef<T>>(
    () => ({
      sortable: true,
      filter: true,
      filterParams: DEFAULT_FILTER_PARAMS,
      resizable: true,
      ...defaultColDef,
    }),
    [defaultColDef],
  );

  // ── 工具栏渲染（左侧业务按钮 / 右侧工具按钮） ──

  const { leftButtons, rightButtons } = useMemo(() => {
    const left: ReactNode[] = [];
    const right: ReactNode[] = [];

    // 自定义工具栏内容（渲染在操作按钮之前）
    if (extraToolbar) {
      left.push(<React.Fragment key="extra">{extraToolbar}</React.Fragment>);
    }

    // 新建按钮
    const createAction = resolvedActions.find((a) => a.type === 'create');
    if (createAction) {
      left.push(
        <Button
          key="create"
          type="primary"
          icon={createAction.icon ?? <PlusOutlined />}
          onClick={handleCreate}
        >
          {createAction.label || createTitle || '新建'}
        </Button>,
      );
    }

    // 批量删除按钮
    const batchDeleteAction = resolvedActions.find(
      (a) =>
        a.type === 'delete' &&
        (a.scope === 'toolbar' || a.scope === 'both' || !a.scope),
    );
    if (batchDeleteAction && selectedRows.length > 0) {
      const confirmText =
        typeof batchDeleteAction.confirm === 'function'
          ? batchDeleteAction.confirm(selectedRows)
          : batchDeleteAction.confirm || `确认删除选中的 ${selectedRows.length} 条记录？`;
      left.push(
        <Popconfirm key="batchDelete" title={confirmText} onConfirm={handleBatchDelete}>
          <Button danger icon={batchDeleteAction.icon ?? <DeleteOutlined />}>
            批量删除({selectedRows.length})
          </Button>
        </Popconfirm>,
      );
    }

    // 自定义工具栏操作（非内置 type）
    const toolbarActions = resolvedActions.filter(
      (a) => a.scope === 'toolbar' || a.scope === 'both' || (!a.scope && !a.type),
    );
    for (const action of toolbarActions) {
      if (action.type) continue; // 跳过内置 type（已处理）
      const disabled = action.singleOnly && selectedRows.length !== 1;
      left.push(
        <Button
          key={action.key}
          type={action.buttonType ?? 'default'}
          danger={action.danger}
          disabled={disabled}
          icon={action.icon}
          onClick={() => action.onClick?.(selectedRows)}
        >
          {action.label}
        </Button>,
      );
    }

    // 刷新按钮（右侧工具区）
    right.push(
      <Button key="refresh" icon={<ReloadOutlined />} onClick={handleRefresh}>
        刷新
      </Button>,
    );

    // 列显隐切换（右侧工具区）
    right.push(
      <ColumnVisibilityToggle key="columnVisibility" gridApi={gridApi as GridApi | null} />,
    );

    return { leftButtons: left, rightButtons: right };
  }, [resolvedActions, extraToolbar, selectedRows, handleCreate, handleBatchDelete, handleRefresh, createTitle, gridApi]);

  // ─ 行选择配置 ──
  // hasRowSelection 仅用于控制工具栏批量操作按钮和选中提示的显示，不再决定 rowSelection 是否启用
  const _hasRowSelection = resolvedActions.some(
    (a) => a.type === 'delete' && a.scope !== 'row',
  ) || resolvedActions.some(
    (a) => !a.type && (a.scope === 'toolbar' || a.scope === 'both' || !a.scope) && !a.singleOnly,
  );

  const rowSelection = rowSelectionProp ?? (enableRowSelection !== false ? 'multiple' as const : undefined);

  // ── Modal 标题 ──
  const modalTitle =
    modalMode === 'create'
      ? (createTitle ?? (isMetaMode && meta ? `新建${meta.label}` : '新建'))
      : (isMetaMode && meta ? `编辑${meta.label}` : '编辑');

  // ── Modal 表单内容 ──
  const modalFormContent = useMemo(() => {
    if (modalMode === 'edit' && editingRecord && typeof resolvedEditFormItems === 'function') {
      return resolvedEditFormItems(editingRecord);
    }
    if (modalMode === 'edit' && resolvedEditFormItems && typeof resolvedEditFormItems !== 'function') {
      return resolvedEditFormItems;
    }
    return resolvedCreateFormItems ?? null;
  }, [modalMode, editingRecord, resolvedCreateFormItems, resolvedEditFormItems]);

  // ── Toolbar Portal（支持将工具栏渲染到 Tabs 的 tabBarExtraContent 中） ──
  const portalCtx = useContext(AgCrudToolbarPortalContext);
  const portalTarget = typeof document !== 'undefined' && portalCtx
    ? document.querySelector(portalCtx.targetSelector)
    : null;

  const toolbarRow = compactToolbar ? (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: designTokens.spacing03,
        marginBottom: portalCtx || viewSwitcher ? undefined : designTokens.spacing03,
      }}
    >
      {headerTitle && (
        <span style={{ fontSize: 16, fontWeight: 600 }}>
          {headerTitle}
        </span>
      )}
      {leftButtons.length > 0 && <Space size={8}>{leftButtons}</Space>}
      <Space size={8}>{rightButtons}</Space>
      {headerExtra && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{headerExtra}</span>}
    </div>
  ) : (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: designTokens.spacing03,
        marginBottom: portalCtx || viewSwitcher ? undefined : designTokens.spacing03,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
        {headerTitle && (
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            {headerTitle}
          </span>
        )}
        <Space size={8}>{leftButtons}</Space>
      </div>
      <Space size={8}>{rightButtons}</Space>
    </div>
  );

  const viewSwitcherNode = viewSwitcher ? (
    <Segmented
      options={viewSwitcher.options}
      value={viewSwitcher.value}
      onChange={viewSwitcher.onChange}
    />
  ) : null;

  return (
    <>
      {/* headerExtra 区域（compactToolbar 模式下已内联到 toolbarRow 末尾，跳过单独行） */}
      {!compactToolbar && headerExtra && <div style={{ marginBottom: designTokens.spacing03 }}>{headerExtra}</div>}

      {/* statusTabs 区域 */}
      {statusTabs && (
        <div style={{ marginBottom: designTokens.spacing03 }}>
          <Segmented
            options={statusTabs.items.map((item) => ({
              label: item.label,
              value: item.key,
            }))}
            value={statusTabs.activeKey}
            onChange={statusTabs.onChange}
          />
        </div>
      )}

      {/* viewSwitcher + 工具栏区域 */}
      {viewSwitcherNode ? (
        <div
          data-ag-crud-view-toolbar-row="true"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: designTokens.spacing03,
            marginBottom: designTokens.spacing03,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center' }}>{viewSwitcherNode}</div>
          {showToolbar && (!portalCtx || !portalTarget) && toolbarRow}
          {showToolbar && portalTarget && createPortal(toolbarRow, portalTarget)}
        </div>
      ) : (
        <>
          {/* 标题 + 工具栏（若启用了 portal 且目标元素存在，则通过 createPortal 渲染到外部容器） */}
          {showToolbar && (!portalCtx || !portalTarget) && toolbarRow}
          {showToolbar && portalTarget && createPortal(toolbarRow, portalTarget)}
        </>
      )}

      {/* 列筛选标签 */}
      {showFilterTags && filterTags.length > 0 && (
        <AgGridFilterTags
          tags={filterTags}
          onRemove={handleRemoveFilterTag}
          onClearAll={handleClearAllFilterTags}
        />
      )}

      {/* 表格：fill 模式下通过 ag-crud-spin-fill 让 Spin 根与内容容器成为 flex 列并撑满父容器 */}
      <Spin
        spinning={loading}
        description="加载中"
        rootClassName={isFillMode ? 'ag-crud-spin-fill' : undefined}
      >
        <SimpleAgGrid<T>
          {...gridProps}
          ref={gridRef}
          autoHeight={autoHeight}
          containerHeight={containerHeight}
          columnDefs={mergedColumnDefs}
          defaultColDef={mergedDefaultColDef}
          rowData={rowData}
          rowSelection={rowSelection}
          onGridReady={(event: GridReadyEvent<T>) => {
            setGridApi(event.api);
            onGridReadyProp?.(event);
          }}
          onSelectionChanged={handleSelectionChanged}
          onSortChanged={handleSortChanged}
          onFilterChanged={handleFilterChanged}
          onBodyScroll={handleBodyScroll}
          onColumnMoved={colPersist.onColumnMoved}
          onColumnResized={colPersist.onColumnResized}
          onColumnPinned={colPersist.onColumnPinned}
          onColumnVisible={colPersist.onColumnVisible}
          onRowClicked={(event) => {
            onGridRowClicked?.(event);
            if (onRowClick && event.data) {
              onRowClick(event.data);
            }
          }}
          pagination={pagination}
          paginationPageSize={resolvedPageSize}
          suppressRowClickSelection={true}
          rowClass={onRowClick ? 'ag-row-clickable' : undefined}
        />
      </Spin>

      {/* 数据加载信息（服务端模式显示已加载数量与总数） */}
      {isServerMode && total > 0 && (
        <div style={{ marginTop: 8, color: designTokens.colorTextSecondary, fontSize: 12 }}>
          {pagination ? `共 ${total} 条记录` : `已加载 ${loadedCount} / 共 ${total}`}
          {!pagination && serverDataSource.loadingMore ? '，正在加载更多...' : null}
        </div>
      )}

      {/* 新建/编辑 Drawer（抽屉） */}
      <Drawer
        title={modalTitle}
        open={modalOpen}
        onClose={handleModalCancel}
        destroyOnHidden={false}
        forceRender
        size={640}
        styles={{ body: { padding: '16px 24px', overflowY: 'auto' } }}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: designTokens.spacing03 }}>
            <Button onClick={handleModalCancel}>取消</Button>
            <Button type="primary" loading={modalLoading} onClick={handleModalOk}>
              确定
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical" initialValues={defaultCreateValues}>
          {modalFormContent}
        </Form>
      </Drawer>
    </>
  );
}

const AgGridCrudPage = forwardRef(AgGridCrudPageInner) as <
  T = AnyRecord,
>(
  props: AgGridCrudPageProps<T> & {
    ref?: React.ForwardedRef<AgGridCrudPageRef<T>> | React.ForwardedRef<AgGridCrudPageRef<AnyRecord>>;
  },
) => React.ReactElement;

export default AgGridCrudPage;
