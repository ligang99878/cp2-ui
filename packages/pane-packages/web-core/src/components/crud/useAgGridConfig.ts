'use client';

import { useState, useCallback, useMemo } from 'react';

/**
 * AG Grid 社区版可配置项类型定义
 * 仅包含运行时可调整且对用户有意义的选项
 */
export interface AgGridConfigState {
  // ── 行与布局 ──
  rowHeight: number;
  headerHeight: number;
  animateRows: boolean;
  rowBuffer: number;
  domLayout: 'normal' | 'autoHeight' | 'print';

  // ── 列行为 ──
  suppressMovableColumns: boolean;
  suppressAutoSize: boolean;
  autoSizePadding: number;
  suppressColumnMoveAnimation: boolean;
  suppressMoveWhenColumnDragging: boolean;
  suppressDragLeaveHidesColumns: boolean;
  maintainColumnOrder: boolean;

  // ── 排序 ──
  suppressMultiSort: boolean;
  alwaysMultiSort: boolean;
  multiSortKey: 'ctrl' | undefined;
  accentedSort: boolean;

  // ── 分页 ──
  pagination: boolean;
  paginationPageSize: number;
  paginationAutoPageSize: boolean;

  // ── 选择 ──
  suppressCellFocus: boolean;
  enableCellTextSelection: boolean;
  suppressRowHoverHighlight: boolean;

  // ── 编辑 ──
  singleClickEdit: boolean;
  suppressClickEdit: boolean;
  stopEditingWhenCellsLoseFocus: boolean;
  enterNavigatesVertically: boolean;
  enterNavigatesVerticallyAfterEdit: boolean;
  undoRedoCellEditing: boolean;
  undoRedoCellEditingLimit: number;

  // ── Tooltip ──
  enableBrowserTooltips: boolean;
  tooltipShowDelay: number;
  tooltipHideDelay: number;
  tooltipMouseTrack: boolean;
  tooltipShowMode: 'standard' | 'whenTruncated';
  tooltipInteraction: boolean;

  // ── 滚动 ──
  alwaysShowHorizontalScroll: boolean;
  alwaysShowVerticalScroll: boolean;
  suppressHorizontalScroll: boolean;
  suppressScrollOnNewData: boolean;
  debounceVerticalScrollbar: boolean;

  // ── 行拖拽 ──
  rowDragManaged: boolean;
  rowDragEntireRow: boolean;
  rowDragMultiRow: boolean;
  suppressRowDrag: boolean;

  // ── 导出 ──
  suppressCsvExport: boolean;

  // ── 渲染 ──
  enableRtl: boolean;
  suppressColumnVirtualisation: boolean;
  suppressRowVirtualisation: boolean;

  // ── 闪烁 ──
  cellFlashDuration: number;
  cellFadeDuration: number;

  // ── 列菜单 ──
  suppressContextMenu: boolean;
  suppressMenuHide: boolean;
  columnMenu: 'new' | 'legacy';
}

/** 默认配置值 */
export const AG_GRID_CONFIG_DEFAULTS: AgGridConfigState = {
  // 行与布局
  rowHeight: 36,
  headerHeight: 36,
  animateRows: false,
  rowBuffer: 10,
  domLayout: 'normal',

  // 列行为
  suppressMovableColumns: false,
  suppressAutoSize: false,
  autoSizePadding: 20,
  suppressColumnMoveAnimation: false,
  suppressMoveWhenColumnDragging: false,
  suppressDragLeaveHidesColumns: false,
  maintainColumnOrder: false,

  // 排序
  suppressMultiSort: false,
  alwaysMultiSort: false,
  multiSortKey: undefined,
  accentedSort: false,

  // 分页
  pagination: false,
  paginationPageSize: 100,
  paginationAutoPageSize: false,

  // 选择
  suppressCellFocus: true,
  enableCellTextSelection: true,
  suppressRowHoverHighlight: false,

  // 编辑（全站禁用行内编辑功能）
  singleClickEdit: false,
  suppressClickEdit: true, // 禁止点击单元格进入编辑模式
  stopEditingWhenCellsLoseFocus: true, // 失去焦点时停止编辑
  enterNavigatesVertically: false,
  enterNavigatesVerticallyAfterEdit: false,
  undoRedoCellEditing: false,
  undoRedoCellEditingLimit: 10,

  // Tooltip
  enableBrowserTooltips: true,
  tooltipShowDelay: 2000,
  tooltipHideDelay: 10000,
  tooltipMouseTrack: false,
  tooltipShowMode: 'standard',
  tooltipInteraction: false,

  // 滚动
  alwaysShowHorizontalScroll: false,
  alwaysShowVerticalScroll: false,
  suppressHorizontalScroll: false,
  suppressScrollOnNewData: false,
  debounceVerticalScrollbar: false,

  // 行拖拽
  rowDragManaged: false,
  rowDragEntireRow: false,
  rowDragMultiRow: false,
  suppressRowDrag: false,

  // 导出
  suppressCsvExport: false,

  // 渲染
  enableRtl: false,
  suppressColumnVirtualisation: false,
  suppressRowVirtualisation: false,

  // 闪烁
  cellFlashDuration: 500,
  cellFadeDuration: 1000,

  // 列菜单
  suppressContextMenu: false,
  suppressMenuHide: true,
  columnMenu: 'new',
};

const STORAGE_KEY = 'ag-grid-config';

function loadFromStorage(): Partial<AgGridConfigState> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored) as Partial<AgGridConfigState>;
    }
  } catch {
    // localStorage 不可用或数据损坏，静默回退到默认值
  }
  return {};
}

function saveToStorage(config: AgGridConfigState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 静默失败
  }
}

export interface UseAgGridConfigReturn {
  /** 当前完整配置 */
  config: AgGridConfigState;
  /** 更新单个配置项 */
  updateConfig: <K extends keyof AgGridConfigState>(key: K, value: AgGridConfigState[K]) => void;
  /** 批量更新配置 */
  updateConfigs: (updates: Partial<AgGridConfigState>) => void;
  /** 重置为默认配置 */
  resetConfig: () => void;
  /** 配置面板是否打开 */
  panelOpen: boolean;
  /** 打开配置面板 */
  openPanel: () => void;
  /** 关闭配置面板 */
  closePanel: () => void;
  /** 配置版本号，用作 AgGridReact key 以强制重建 Grid 实例 */
  configVersion: number;
  /** 应用配置（递增版本号触发 Grid 重建，使 Initial 属性生效） */
  applyConfig: () => void;
}

/**
 * useAgGridConfig - AG Grid 配置管理 Hook
 *
 * 管理 AG Grid 社区版运行时配置，支持 localStorage 持久化。
 * 配置变更即时生效，无需刷新。
 */
export function useAgGridConfig(): UseAgGridConfigReturn {
  const [config, setConfig] = useState<AgGridConfigState>(() => ({
    ...AG_GRID_CONFIG_DEFAULTS,
    ...loadFromStorage(),
  }));
  const [panelOpen, setPanelOpen] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const updateConfig = useCallback(<K extends keyof AgGridConfigState>(
    key: K,
    value: AgGridConfigState[K],
  ) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveToStorage(next);
      return next;
    });
  }, []);

  const updateConfigs = useCallback((updates: Partial<AgGridConfigState>) => {
    setConfig((prev) => {
      const next = { ...prev, ...updates };
      saveToStorage(next);
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(AG_GRID_CONFIG_DEFAULTS);
    saveToStorage(AG_GRID_CONFIG_DEFAULTS);
  }, []);

  const openPanel = useCallback(() => setPanelOpen(true), []);
  const closePanel = useCallback(() => setPanelOpen(false), []);
  const applyConfig = useCallback(() => setConfigVersion((v) => v + 1), []);

  return useMemo(() => ({
    config,
    updateConfig,
    updateConfigs,
    resetConfig,
    panelOpen,
    openPanel,
    closePanel,
    configVersion,
    applyConfig,
  }), [config, updateConfig, updateConfigs, resetConfig, panelOpen, openPanel, closePanel, configVersion, applyConfig]);
}
