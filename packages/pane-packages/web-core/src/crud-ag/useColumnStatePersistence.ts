import { useCallback, useRef } from 'react';
import type { GridApi, ColumnMovedEvent, ColumnResizedEvent, ColumnPinnedEvent, ColumnVisibleEvent, ColumnState } from 'ag-grid-community';

const STORAGE_PREFIX = 'ag-col-state:';

function storageKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

function loadColumnState(key: string): ColumnState[] | null {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return null;
    return JSON.parse(raw) as ColumnState[];
  } catch {
    return null;
  }
}

function saveColumnState(key: string, state: ColumnState[]): void {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(state));
  } catch {
    // localStorage 不可用时静默忽略
  }
}

export interface UseColumnStatePersistenceOptions {
  /**
   * localStorage key 后缀，唯一标识该表格。
   * 传入时启用持久化，不传时整个 hook 为 no-op（无操作）。
   */
  persistColumnStateKey?: string;
}

export interface UseColumnStatePersistenceResult {
  /**
   * 在 onGridReady 中调用，从 localStorage 恢复已保存的列状态。
   */
  onGridReady: (api: GridApi) => void;
  /**
   * 传给 SimpleAgGrid/AgGridReact 的列变化事件处理器，列移动/调整宽度/固定/显隐时自动保存。
   */
  onColumnMoved: (event: ColumnMovedEvent) => void;
  onColumnResized: (event: ColumnResizedEvent) => void;
  onColumnPinned: (event: ColumnPinnedEvent) => void;
  onColumnVisible: (event: ColumnVisibleEvent) => void;
}

/**
 * useColumnStatePersistence
 *
 * 为 AgGridCrudPage 提供列状态（顺序/宽度/固定/显隐）的 localStorage 持久化能力。
 * 传入 persistColumnStateKey 时启用；不传时所有处理器为 no-op，不影响表格行为。
 *
 * 使用方式：
 * ```tsx
 * const colPersist = useColumnStatePersistence({ persistColumnStateKey: 'my-table' });
 * // onGridReady 中：colPersist.onGridReady(event.api)
 * // 事件：onColumnMoved={colPersist.onColumnMoved} 等
 * ```
 */
export function useColumnStatePersistence(
  options: UseColumnStatePersistenceOptions,
): UseColumnStatePersistenceResult {
  const { persistColumnStateKey } = options;

  // 用 ref 保存 key，避免 useCallback 依赖项变化
  const keyRef = useRef(persistColumnStateKey);
  keyRef.current = persistColumnStateKey;

  const onGridReady = useCallback((api: GridApi) => {
    const key = keyRef.current;
    if (!key) return;
    const saved = loadColumnState(key);
    if (!saved) return;
    // 延迟一个微任务，确保 AG Grid 完成列定义初始化和 autoSizeStrategy 后再应用列状态，
    // 避免被 SimpleAgGrid 内部的 autoSizeAllColumns 调用覆盖。
    // setTimeout 0 足以将恢复操作排在初始化帧之后。
    setTimeout(() => {
      api.applyColumnState({ state: saved, applyOrder: true });
    }, 0);
  }, []);

  const persist = useCallback((api: GridApi) => {
    const key = keyRef.current;
    if (!key) return;
    const state = api.getColumnState();
    saveColumnState(key, state);
  }, []);

  const onColumnMoved = useCallback((event: ColumnMovedEvent) => {
    // finished=true 表示拖拽结束，避免中间状态频繁写入
    if (!event.finished) return;
    persist(event.api);
  }, [persist]);

  const onColumnResized = useCallback((event: ColumnResizedEvent) => {
    if (!event.finished) return;
    persist(event.api);
  }, [persist]);

  const onColumnPinned = useCallback((event: ColumnPinnedEvent) => {
    persist(event.api);
  }, [persist]);

  const onColumnVisible = useCallback((event: ColumnVisibleEvent) => {
    persist(event.api);
  }, [persist]);

  return {
    onGridReady,
    onColumnMoved,
    onColumnResized,
    onColumnPinned,
    onColumnVisible,
  };
}
