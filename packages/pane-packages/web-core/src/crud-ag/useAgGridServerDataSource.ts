'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSiteConfig } from '../context/SiteConfigContext';
import type { AgGridFilterModelEntry } from '../components/crud/ag-grid-filter-utils';

// ── Types ──────────────────────────────────────────────────────────

export interface UseAgGridServerDataSourceOptions {
  apiEndpoint: string;
  /** 额外固定查询参数（如 statusTabs 切换时传入的 status） */
  extraParams?: Record<string, unknown>;
  /** 每批条数，默认 20 */
  pageSize?: number;
  /** paged=传统分页；append=滚动追加 */
  mode?: 'paged' | 'append';
}

export interface UseAgGridServerDataSourceResult<T> {
  rowData: T[];
  loading: boolean;
  loadingMore: boolean;
  total: number;
  loadedCount: number;
  hasMore: boolean;
  /** AG Grid onFilterChanged 事件处理 */
  onFilterChanged: (filterModel: Record<string, unknown>) => void;
  /** AG Grid onSortChanged 事件处理 */
  onSortChanged: (sortModel: { colId: string; sort: 'asc' | 'desc' }[]) => void;
  /** 分页变化事件处理 */
  onPaginationChanged: (page: number, pageSize: number) => void;
  /** 滚动追加模式下加载下一批 */
  loadNextPage: () => void;
  /** 手动刷新当前数据 */
  refresh: () => void;
  /** 更新额外查询参数（会重新请求数据） */
  setExtraParams: (params: Record<string, unknown>) => void;
}

// ── Filter model → query params ────────────────────────────────────

/**
 * 将 AG Grid 的 filterModel 转换为后端 REST API 查询参数。
 *
 * 转换规则（对齐现有后端 API 的 flat params 风格）：
 * - agTextColumnFilter → { fieldName: filterValue }
 * - agNumberColumnFilter（equals）→ { fieldName: value }
 * - agNumberColumnFilter（range）→ { fieldNameGte / fieldNameLte }
 * - agDateColumnFilter（range）→ { fieldNameStart / fieldNameEnd }
 * - agSetColumnFilter → { fieldName: 'val1,val2' }
 */
function agFilterModelToParams(
  filterModel: Record<string, AgGridFilterModelEntry>,
): Record<string, unknown> {
  const params: Record<string, unknown> = {};

  for (const [fieldName, model] of Object.entries(filterModel)) {
    if (!model) continue;

    // agSetColumnFilter（values 数组）
    if (model.values && Array.isArray(model.values) && model.values.length > 0) {
      params[fieldName] = model.values.join(',');
      continue;
    }

    const filterType = model.filterType || model.type;

    switch (filterType) {
      case 'text': {
        if (model.filter != null && model.filter !== '') {
          params[fieldName] = model.filter;
        }
        break;
      }

      case 'number': {
        const numType = model.type as string;
        if (numType === 'equals' && model.filter != null) {
          params[fieldName] = model.filter;
        } else if (numType === 'greaterThan' && model.filter != null) {
          params[`${fieldName}Gte`] = model.filter;
        } else if (numType === 'lessThan' && model.filter != null) {
          params[`${fieldName}Lte`] = model.filter;
        } else if (numType === 'inRange') {
          if (model.filter != null) params[`${fieldName}Gte`] = model.filter;
          if (model.filterTo != null) params[`${fieldName}Lte`] = model.filterTo;
        } else if (numType === 'greaterThanOrEqual' && model.filter != null) {
          params[`${fieldName}Gte`] = model.filter;
        } else if (numType === 'lessThanOrEqual' && model.filter != null) {
          params[`${fieldName}Lte`] = model.filter;
        }
        break;
      }

      case 'date': {
        const dateType = model.type as string;
        if (dateType === 'equals' && model.dateFrom) {
          params[`${fieldName}Start`] = model.dateFrom;
          params[`${fieldName}End`] = model.dateFrom;
        } else if (dateType === 'inRange') {
          if (model.dateFrom) params[`${fieldName}Start`] = model.dateFrom;
          if (model.dateTo) params[`${fieldName}End`] = model.dateTo;
        } else if (dateType === 'greaterThan' && model.dateFrom) {
          params[`${fieldName}Start`] = model.dateFrom;
        } else if (dateType === 'lessThan' && model.dateFrom) {
          params[`${fieldName}End`] = model.dateFrom;
        }
        break;
      }

      default: {
        // Fallback：有 filter 值直接透传
        if (model.filter != null && model.filter !== '') {
          params[fieldName] = model.filter;
        }
        break;
      }
    }
  }

  return params;
}

// ── Hook ───────────────────────────────────────────────────────────

/**
 * useAgGridServerDataSource — 将 AG Grid 的筛选/排序/分页状态
 * 转换为后端 REST API 查询参数并自动获取数据。
 *
 * 后端 API 约定（与现有 ProCrudPage / createCrudHooks 对齐）：
 * - 分页: ?page=1&pageSize=20
 * - 排序: ?sortBy=name&sortOrder=asc
 * - 筛选: flat params（?status=active&nameGte=5）
 */
export function useAgGridServerDataSource<T = Record<string, unknown>>(
  options: UseAgGridServerDataSourceOptions,
): UseAgGridServerDataSourceResult<T> {
  const { apiEndpoint, pageSize: defaultPageSize = 20, mode = 'paged' } = options;
  const { apiClient } = useSiteConfig();
  const queryClient = useQueryClient();

  // ── 内部状态 ──
  const [page, setPage] = useState(1);
  const [currentPageSize, setCurrentPageSize] = useState(defaultPageSize);
  const [sortModel, setSortModel] = useState<{ colId: string; sort: 'asc' | 'desc' }[]>([]);
  const [filterModel, setFilterModel] = useState<Record<string, AgGridFilterModelEntry>>({});
  const [extraParams, setExtraParamsState] = useState<Record<string, unknown>>(
    options.extraParams ?? {},
  );
  const [rowData, setRowData] = useState<T[]>([]);
  const [total, setTotal] = useState(0);

  const resetData = useCallback(() => {
    setPage(1);
    setRowData([]);
    setTotal(0);
  }, []);

  // 当外部 extraParams 变化时同步到内部状态
  const prevExtraParamsRef = useRef(options.extraParams);
  useEffect(() => {
    if (options.extraParams && options.extraParams !== prevExtraParamsRef.current) {
      prevExtraParamsRef.current = options.extraParams;
      setExtraParamsState(options.extraParams);
      resetData();
    }
  }, [options.extraParams, resetData]);

  useEffect(() => {
    setCurrentPageSize(defaultPageSize);
    resetData();
  }, [defaultPageSize, resetData]);

  // ── 构建查询参数 ──
  const queryParams = buildQueryParams({
    page,
    pageSize: currentPageSize,
    sortModel,
    filterModel,
    extraParams,
  });

  // queryKey 包含所有影响数据的参数
  const queryKey = [apiEndpoint, queryParams];

  // ── 数据获取 ──
  const { data, isLoading, isRefetching } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await apiClient.get(apiEndpoint, { params: queryParams });
      const resData = res.data;
      // 兼容分页和非分页响应
      const items = Array.isArray(resData?.data)
        ? resData.data
        : Array.isArray(resData?.items)
          ? resData.items
          : Array.isArray(resData)
            ? resData
            : [];
      const nextTotal = resData?.meta?.total ?? resData?.total ?? items.length;
      return { items: items as T[], page, total: nextTotal };
    },
    enabled: !!apiEndpoint,
    placeholderData: (prev) => prev, // 避免切换页码时闪烁
  });

  useEffect(() => {
    if (!data) return;
    setTotal(data.total);
    setRowData((prev) => {
      if (mode === 'append' && data.page > 1) {
        return mergeUniqueRows(prev, data.items);
      }
      return data.items;
    });
  }, [data, mode]);

  // ── 事件处理 ──

  const onFilterChanged = useCallback((newFilterModel: Record<string, unknown>) => {
    setFilterModel(newFilterModel as Record<string, AgGridFilterModelEntry>);
    resetData();
  }, [resetData]);

  const onSortChanged = useCallback(
    (newSortModel: { colId: string; sort: 'asc' | 'desc' }[]) => {
      setSortModel(newSortModel);
      resetData();
    },
    [resetData],
  );

  const onPaginationChanged = useCallback((newPage: number, newPageSize: number) => {
    setPage(newPage);
    if (newPageSize !== currentPageSize) {
      setCurrentPageSize(newPageSize);
      resetData();
    }
  }, [currentPageSize, resetData]);

  const hasMore = total > rowData.length;

  const loadNextPage = useCallback(() => {
    if (mode !== 'append' || isLoading || isRefetching || !hasMore) return;
    setPage((current) => current + 1);
  }, [mode, isLoading, isRefetching, hasMore]);

  const refresh = useCallback(() => {
    resetData();
    queryClient.invalidateQueries({ queryKey: [apiEndpoint] });
  }, [queryClient, apiEndpoint, resetData]);

  const setExtraParams = useCallback((params: Record<string, unknown>) => {
    setExtraParamsState(params);
    resetData();
  }, [resetData]);

  const loadingMore = isRefetching && rowData.length > 0;

  return {
    rowData,
    loading: isLoading || (isRefetching && rowData.length === 0),
    loadingMore,
    total,
    loadedCount: rowData.length,
    hasMore,
    onFilterChanged,
    onSortChanged,
    onPaginationChanged,
    loadNextPage,
    refresh,
    setExtraParams,
  };
}

function mergeUniqueRows<T>(currentRows: T[], nextRows: T[]): T[] {
  const seen = new Set(currentRows.map((row) => getRowIdentity(row)).filter(Boolean));
  const merged = [...currentRows];

  for (const row of nextRows) {
    const identity = getRowIdentity(row);
    if (identity && seen.has(identity)) continue;
    if (identity) seen.add(identity);
    merged.push(row);
  }

  return merged;
}

function getRowIdentity(row: unknown): string | undefined {
  if (!row || typeof row !== 'object') return undefined;
  const record = row as Record<string, unknown>;
  const identity = record.id ?? record.key;
  return identity == null ? undefined : String(identity);
}
// ── Helper ─────────────────────────────────────────────────────────

interface BuildQueryParamsInput {
  page: number;
  pageSize: number;
  sortModel: { colId: string; sort: 'asc' | 'desc' }[];
  filterModel: Record<string, AgGridFilterModelEntry>;
  extraParams: Record<string, unknown>;
}

function buildQueryParams(input: BuildQueryParamsInput): Record<string, unknown> {
  const { page, pageSize, sortModel, filterModel, extraParams } = input;

  const params: Record<string, unknown> = {
    page,
    pageSize,
    ...extraParams,
    ...agFilterModelToParams(filterModel),
  };

  // 排序：使用后端已有的 sortBy + sortOrder 格式
  if (sortModel.length > 0) {
    // 取第一个排序条件（后端目前只支持单字段排序）
    const firstSort = sortModel[0];
    if (firstSort) {
      params.sortBy = firstSort.colId;
      params.sortOrder = firstSort.sort;
    }
  }

  return params;
}
