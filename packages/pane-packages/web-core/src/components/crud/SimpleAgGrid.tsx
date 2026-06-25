'use client';

import React, { useMemo, useContext, useRef, useEffect, useImperativeHandle, useCallback } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import type { AgGridReactProps } from 'ag-grid-react';
import type { GetRowIdParams, RowStyle, RowClassParams, GridSizeChangedEvent } from 'ag-grid-community';
import { AG_GRID_LOCALE_ZH } from '../../styles/ag-grid-locale-zh';
import { useAgGridConfig } from './useAgGridConfig';
import { ThemeContext } from '../../context/ThemeContext';

// AG Grid v35+ requires explicit module registration (idempotent)
ModuleRegistry.registerModules([AllCommunityModule]);

/**
 * Internal only: SimpleAgGrid is the AG Grid rendering base used by AgGridCrudPage.
 * Business code must import AgGridCrudPage instead.
 */
export interface SimpleAgGridProps<T = Record<string, unknown>> extends AgGridReactProps<T> {
  /** true → domLayout="autoHeight"，适合小表格、嵌套子表 */
  autoHeight?: boolean;
  /** 容器固定高度，适合滚动表格 (如 400 或 'calc(100vh - 300px)') */
  containerHeight?: number | string;
  /** 外层 div 样式 */
  wrapperStyle?: React.CSSProperties;
  /** 外层 div className */
  wrapperClassName?: string;
}

/**
 * SimpleAgGrid - AG Grid 通用包装组件
 *
 * 封装 AG Grid 的通用默认配置（主题、本地化、行ID、合计行加粗等），
 * 所有 props 均可被调用方覆盖。
 *
 * 用法：
 * - 小表格（自适应高度）: <SimpleAgGrid autoHeight rowData={...} columnDefs={...} />
 * - 固定高度表格: <SimpleAgGrid containerHeight={400} rowData={...} columnDefs={...} />
 * - 撑满容器: <SimpleAgGrid rowData={...} columnDefs={...} /> (外层需 flex:1 + minHeight:0 或确定高度)
 */
function SimpleAgGridInner<T>(
  props: SimpleAgGridProps<T>,
  ref: React.ForwardedRef<AgGridReact<T>>,
) {
  const {
    autoHeight,
    containerHeight,
    wrapperStyle,
    wrapperClassName,
    theme,
    localeText,
    suppressCellFocus,
    animateRows,
    getRowId,
    getRowStyle: getRowStyleProp,
    domLayout,
    defaultColDef: defaultColDefProp,
    enableBrowserTooltips,
    enableCellTextSelection,
    rowData,
    onGridReady: onGridReadyProp,
    onGridSizeChanged: onGridSizeChangedProp,
    // 默认将 AG Grid popup（筛选/列菜单等）渲染到 document.body，
    // 避免被外层 overflow:hidden 容器裁剪或定位偏移，确保全站表格弹窗视觉一致。
    popupParent = typeof document !== 'undefined' ? document.body : undefined,
    // 默认自适应列宽：按列头与单元格内容计算宽度，并允许扩展铺满容器；调用方可显式传入覆盖
    autoSizeStrategy = { type: 'fitCellContents', skipHeader: false, scaleUpToFitGridWidth: false } as AgGridReactProps<T>['autoSizeStrategy'],
    ...restProps
  } = props;

  // AG Grid 全局配置（从 localStorage 读取，在平台设置页面管理）
  const { config: gridConfig } = useAgGridConfig();

  // 从 ThemeContext 获取完整聚合的 AG Grid 主题（包含 remote API 主题 + appearance preset + local overrides）。
  // 使用 useContext(ThemeContext) 而非 useTheme()，确保在 ThemeProvider 外使用时不会抛异常。
  // 若 ThemeProvider 未挂载（极端边缘场景），fallback 到 null，由 AG Grid 使用内置默认主题。
  const themeContext = useContext(ThemeContext);
  const contextAgTheme = themeContext?.agTheme ?? null;

  const internalRef = useRef<AgGridReact<T>>(null);
  useImperativeHandle(ref, () => internalRef.current!, []);

  // Track whether grid is ready to receive API calls.
  const isGridReady = useRef(false);

  // 容器尺寸变化（如侧边栏 width 0.25s 过渡动画）会触发 AG Grid 内部 resize
  // 监听并执行 sizeColumnsToFit，覆盖 autoSizeStrategy 的列宽计算结果。
  // 通过 onGridSizeChanged 事件 + 防抖在过渡动画结束后重新执行 autoSizeAllColumns，
  // 保证列宽自适应（fitCellContents）持续生效。
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handleGridSizeChanged = useCallback((event: GridSizeChangedEvent<T>) => {
    // 优先调用外部传入的 onGridSizeChanged，再执行内部自适应逻辑
    onGridSizeChangedProp?.(event);
    if (resizeTimerRef.current) {
      clearTimeout(resizeTimerRef.current);
    }
    // 延迟 300ms 等待 CSS 过渡（侧边栏 width 0.25s）完成后重新计算列宽
    resizeTimerRef.current = setTimeout(() => {
      if (internalRef.current?.api) {
        internalRef.current.api.autoSizeAllColumns(false);
      }
    }, 300);
  }, [onGridSizeChangedProp]);

  // 卸载时清理定时器，避免组件销毁后回调还在尝试访问 internalRef
  useEffect(() => {
    return () => {
      if (resizeTimerRef.current) {
        clearTimeout(resizeTimerRef.current);
      }
    };
  }, []);

  // Keep latest rowData in a ref so onGridReady can apply it without
  // re-creating the callback every time rowData changes.
  const rowDataRef = useRef(rowData);
  rowDataRef.current = rowData;

  // When rowData changes, explicitly apply via Grid API to ensure AG Grid
  // picks up the update even when its internal React prop-diffing misses it
  // (known issue with AG Grid v31+ immutable data mode + React state libraries).
  useEffect(() => {
    console.warn('[SimpleAgGrid] useEffect rowData changed, isGridReady:', isGridReady.current, 'hasApi:', !!internalRef.current?.api, 'rowCount:', Array.isArray(rowData) ? rowData.length : 'N/A');
    if (isGridReady.current && internalRef.current?.api && rowData !== undefined) {
      console.warn('[SimpleAgGrid] applying rowData + refreshCells force:true');
      internalRef.current.api.setGridOption('rowData', rowData);
      // Force all cell renderers to re-render — AG Grid's internal change
      // detection may skip re-rendering React functional cellRenderers when
      // data changes arrive via both prop and API in the same render cycle.
      internalRef.current.api.refreshCells({ force: true });
      // 数据更新后重新计算列宽，确保自适应持续生效
      setTimeout(() => {
        internalRef.current?.api?.autoSizeAllColumns(false);
      }, 0);
    }
  }, [rowData]);

  // 默认 getRowId: 取 id 或 key
  const defaultGetRowId = useMemo(() => {
    if (getRowId) return getRowId;
    return (params: GetRowIdParams<T>) => {
      const data = params.data as Record<string, unknown>;
      const id = data?.id ?? data?.key ?? data?._layerRowId;
      return id != null ? String(id) : `row_${params.level}_${String(data?.pieceId ?? '')}`;
    };
  }, [getRowId]);

  // 合计行（pinnedBottom）自动加粗
  const defaultGetRowStyle = useMemo(() => {
    if (getRowStyleProp) return getRowStyleProp;
    return (params: RowClassParams<T>): RowStyle | undefined => {
      if (params.node.rowPinned) {
        return { fontWeight: 'bold' };
      }
      return undefined;
    };
  }, [getRowStyleProp]);

  // 默认列定义：排序、文字截断时 hover 显示完整内容
  const mergedDefaultColDef = useMemo(() => ({
    sortable: true,
    tooltipValueGetter: (params: { value?: unknown }) =>
      params.value != null ? String(params.value) : undefined,
    ...defaultColDefProp,
  }), [defaultColDefProp]);

  // 容器样式计算
  const computedWrapperStyle = useMemo<React.CSSProperties>(() => {
    const base: React.CSSProperties = { width: '100%' };
    if (autoHeight) {
      // autoHeight 模式无需容器高度，AG Grid 按内容自适应
    } else if (containerHeight != null) {
      base.height = typeof containerHeight === 'number' ? `${containerHeight}px` : containerHeight;
      // CSS Grid 让 AgGridReact root div 自动拉伸填满容器
      // block 子元素不会自动继承 computed height，需要 Grid/Flex 布局强制拉伸
      base.display = 'grid';
    } else {
      // 默认撑满父容器：flex:1 + height:100% 让表格填满可用空间。
      // 父级为 flex 列时 flex:1 生效；父级有确定高度时 height:100% 生效。
      // minHeight 兜底防止父级无高度时塌陷，不影响撑满。
      base.flex = '1 1 0%';
      base.height = '100%';
      base.minHeight = 200;
      base.display = 'grid';
    }
    return { ...base, ...wrapperStyle };
  }, [autoHeight, containerHeight, wrapperStyle]);

  return (
    <div style={computedWrapperStyle} className={wrapperClassName}>
      <AgGridReact<T>
        ref={internalRef}
        theme={theme ?? contextAgTheme ?? undefined}
        localeText={localeText ?? AG_GRID_LOCALE_ZH}
        popupParent={popupParent}
        // 配置面板值 → props 覆盖 → 默认值
        suppressCellFocus={suppressCellFocus ?? gridConfig.suppressCellFocus}
        animateRows={animateRows ?? gridConfig.animateRows}
        enableBrowserTooltips={enableBrowserTooltips ?? gridConfig.enableBrowserTooltips}
        enableCellTextSelection={enableCellTextSelection ?? gridConfig.enableCellTextSelection}
        rowHeight={restProps.rowHeight ?? gridConfig.rowHeight}
        headerHeight={restProps.headerHeight ?? gridConfig.headerHeight}
        rowBuffer={restProps.rowBuffer ?? gridConfig.rowBuffer}
        suppressMovableColumns={restProps.suppressMovableColumns ?? gridConfig.suppressMovableColumns}
        suppressAutoSize={restProps.suppressAutoSize ?? gridConfig.suppressAutoSize}
        autoSizePadding={restProps.autoSizePadding ?? gridConfig.autoSizePadding}
        maintainColumnOrder={restProps.maintainColumnOrder ?? gridConfig.maintainColumnOrder}
        suppressMultiSort={restProps.suppressMultiSort ?? gridConfig.suppressMultiSort}
        alwaysMultiSort={restProps.alwaysMultiSort ?? gridConfig.alwaysMultiSort}
        multiSortKey={restProps.multiSortKey ?? gridConfig.multiSortKey}
        accentedSort={restProps.accentedSort ?? gridConfig.accentedSort}
        pagination={restProps.pagination ?? gridConfig.pagination}
        paginationPageSize={restProps.paginationPageSize ?? gridConfig.paginationPageSize}
        paginationAutoPageSize={restProps.paginationAutoPageSize ?? gridConfig.paginationAutoPageSize}
        suppressRowHoverHighlight={restProps.suppressRowHoverHighlight ?? gridConfig.suppressRowHoverHighlight}
        singleClickEdit={restProps.singleClickEdit ?? gridConfig.singleClickEdit}
        suppressClickEdit={restProps.suppressClickEdit ?? gridConfig.suppressClickEdit}
        stopEditingWhenCellsLoseFocus={restProps.stopEditingWhenCellsLoseFocus ?? gridConfig.stopEditingWhenCellsLoseFocus}
        enterNavigatesVertically={restProps.enterNavigatesVertically ?? gridConfig.enterNavigatesVertically}
        enterNavigatesVerticallyAfterEdit={restProps.enterNavigatesVerticallyAfterEdit ?? gridConfig.enterNavigatesVerticallyAfterEdit}
        undoRedoCellEditing={restProps.undoRedoCellEditing ?? gridConfig.undoRedoCellEditing}
        undoRedoCellEditingLimit={restProps.undoRedoCellEditingLimit ?? gridConfig.undoRedoCellEditingLimit}
        tooltipShowDelay={restProps.tooltipShowDelay ?? gridConfig.tooltipShowDelay}
        tooltipHideDelay={restProps.tooltipHideDelay ?? gridConfig.tooltipHideDelay}
        tooltipMouseTrack={restProps.tooltipMouseTrack ?? gridConfig.tooltipMouseTrack}
        tooltipShowMode={restProps.tooltipShowMode ?? gridConfig.tooltipShowMode}
        tooltipInteraction={restProps.tooltipInteraction ?? gridConfig.tooltipInteraction}
        alwaysShowHorizontalScroll={restProps.alwaysShowHorizontalScroll ?? gridConfig.alwaysShowHorizontalScroll}
        alwaysShowVerticalScroll={restProps.alwaysShowVerticalScroll ?? gridConfig.alwaysShowVerticalScroll}
        suppressHorizontalScroll={restProps.suppressHorizontalScroll ?? gridConfig.suppressHorizontalScroll}
        suppressScrollOnNewData={restProps.suppressScrollOnNewData ?? gridConfig.suppressScrollOnNewData}
        debounceVerticalScrollbar={restProps.debounceVerticalScrollbar ?? gridConfig.debounceVerticalScrollbar}
        rowDragManaged={restProps.rowDragManaged ?? gridConfig.rowDragManaged}
        rowDragEntireRow={restProps.rowDragEntireRow ?? gridConfig.rowDragEntireRow}
        rowDragMultiRow={restProps.rowDragMultiRow ?? gridConfig.rowDragMultiRow}
        suppressRowDrag={restProps.suppressRowDrag ?? gridConfig.suppressRowDrag}
        suppressCsvExport={restProps.suppressCsvExport ?? gridConfig.suppressCsvExport}
        enableRtl={restProps.enableRtl ?? gridConfig.enableRtl}
        suppressColumnVirtualisation={restProps.suppressColumnVirtualisation ?? gridConfig.suppressColumnVirtualisation}
        suppressRowVirtualisation={restProps.suppressRowVirtualisation ?? gridConfig.suppressRowVirtualisation}
        cellFlashDuration={restProps.cellFlashDuration ?? gridConfig.cellFlashDuration}
        cellFadeDuration={restProps.cellFadeDuration ?? gridConfig.cellFadeDuration}
        suppressContextMenu={restProps.suppressContextMenu ?? gridConfig.suppressContextMenu}
        suppressMenuHide={restProps.suppressMenuHide ?? gridConfig.suppressMenuHide}
        columnMenu={restProps.columnMenu ?? gridConfig.columnMenu}
        autoSizeStrategy={autoSizeStrategy}
        onGridSizeChanged={handleGridSizeChanged}
        defaultColDef={mergedDefaultColDef}
        getRowId={defaultGetRowId}
        getRowStyle={defaultGetRowStyle}
        // domLayout 解析优先级：显式 prop > autoHeight → 'autoHeight' >
        // containerHeight 模式尊重全局配置 > 默认(fill)模式不设置以尊重容器高度
        domLayout={
          domLayout
          ?? (autoHeight ? 'autoHeight'
            : containerHeight != null && gridConfig.domLayout !== 'normal' ? gridConfig.domLayout
            : undefined)
        }
        rowData={rowData}
        onGridReady={(params) => {
          isGridReady.current = true;
          console.warn('[SimpleAgGrid] onGridReady fired');
          
          // 【防御性检查】确保主题对象已正确初始化，避免 AG Grid v31+ 的初始化竞争条件
          if (!theme && !contextAgTheme) {
            console.error('[SimpleAgGrid] Theme not initialized, skipping grid setup');
            return;
          }
          
          // Apply current rowData via API on grid ready.
          // This fixes a race condition where rowData arrives synchronously
          // before the grid initializes (e.g. mock data, cached data, React
          // StrictMode double-mount), causing the useEffect to skip the update
          // because isGridReady was false at the time.
          const currentRowData = rowDataRef.current;
          if (currentRowData !== undefined && internalRef.current?.api) {
            console.warn('[SimpleAgGrid] onGridReady: applying rowData via API, rowCount:', Array.isArray(currentRowData) ? currentRowData.length : 'N/A');
            internalRef.current.api.setGridOption('rowData', currentRowData);
          }
          onGridReadyProp?.(params);
        }}
        {...restProps}
      />
    </div>
  );
}

const SimpleAgGrid = React.forwardRef(SimpleAgGridInner) as <T = Record<string, unknown>>(
  props: SimpleAgGridProps<T> & { ref?: React.ForwardedRef<AgGridReact<T>> },
) => React.ReactElement;

export default SimpleAgGrid;
