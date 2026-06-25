import React from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import axios from 'axios';
import type { ColDef } from 'ag-grid-community';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { SimpleAgGridProps } from '../../src/components/crud/SimpleAgGrid';
import AgGridCrudPage, { getCrudFailureMessage, type AgGridCrudPageProps } from '../../src/crud-ag/AgGridCrudPage';
import { SiteConfigProvider, type SiteConfig } from '../../src/context/SiteConfigContext';

const gridMockState = vi.hoisted(() => ({
  lastProps: undefined as SimpleAgGridProps<Record<string, unknown>> | undefined,
}));

const dataSourceMockState = vi.hoisted(() => ({
  lastOptions: undefined as unknown,
}));

vi.mock('../../src/components/crud/SimpleAgGrid', () => ({
  default: (props: SimpleAgGridProps<Record<string, unknown>>) => {
    gridMockState.lastProps = props;
    return null;
  },
}));

vi.mock('../../src/crud-ag/ColumnVisibilityToggle', () => ({
  ColumnVisibilityToggle: () => null,
}));

vi.mock('../../src/crud-ag/useAgGridServerDataSource', () => ({
  useAgGridServerDataSource: (options: unknown) => {
    dataSourceMockState.lastOptions = options;
    return {
      hasMore: true,
      loadedCount: 20,
      loading: false,
      loadingMore: false,
      loadNextPage: () => undefined,
      onFilterChanged: () => undefined,
      onPaginationChanged: () => undefined,
      onSortChanged: () => undefined,
      refresh: () => undefined,
      rowData: Array.from({ length: 20 }, (_, index) => ({ id: `row-${index + 1}` })),
      setExtraParams: () => undefined,
      total: 40,
    };
  },
}));

const apiClient = axios.create();

const siteConfig: SiteConfig = {
  apiClient,
  loginPath: '/login',
  siteName: '测试站点',
  logoSrc: '',
  logoFullSrc: '',
  menuGroups: [],
  tabRegistry: {},
  pathToTab: () => null,
  tabToPath: () => '/',
};

const columnDefs: ColDef<Record<string, unknown>>[] = [
  { field: 'name', headerName: '名称' },
];

type MinimalFilterChangedEvent = {
  api: {
    getFilterModel: () => Record<string, unknown>;
  };
};

function emitFilterChanged(filterModel: Record<string, unknown>) {
  const handler = gridMockState.lastProps?.onFilterChanged as ((event: MinimalFilterChangedEvent) => void) | undefined;
  handler?.({
    api: {
      getFilterModel: () => filterModel,
    },
  });
}

function renderCrudPage(extraProps: Partial<AgGridCrudPageProps<Record<string, unknown>>> = {}) {
  const queryClient = new QueryClient();
  const props = {
    actions: [],
    columnDefs,
    enableRowSelection: false,
    rowData: [{ id: 'row-1', name: '测试行' }],
    ...extraProps,
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <SiteConfigProvider config={siteConfig}>
        <AgGridCrudPage<Record<string, unknown>> {...props} />
      </SiteConfigProvider>
    </QueryClientProvider>,
  );
}

describe('AgGridCrudPage 受控表格参数', () => {
  beforeEach(() => {
    gridMockState.lastProps = undefined;
    dataSourceMockState.lastOptions = undefined;
  });

  it('默认关闭分页以支持滚动浏览列表数据', () => {
    renderCrudPage();

    expect(gridMockState.lastProps?.pagination).toBe(false);
  });

  it('允许调用方开启分页以支持特殊列表页', () => {
    renderCrudPage({ pagination: true });

    expect(gridMockState.lastProps?.pagination).toBe(true);
  });

  it('服务端默认使用滚动追加模式并显示已加载数量', () => {
    renderCrudPage({ apiEndpoint: '/api/items', rowData: undefined });

    const options = dataSourceMockState.lastOptions as Record<string, unknown>;
    expect(options.mode).toBe('append');
    expect(options.pageSize as number).toBeGreaterThanOrEqual(50);
    expect(options.pageSize as number).toBeLessThanOrEqual(200);
    expect(screen.queryByText('已加载 20 / 共 40')).not.toBeNull();
  });

  it('允许调用方覆盖分页条数', () => {
    renderCrudPage({ paginationPageSize: 100 });

    expect(gridMockState.lastProps?.paginationPageSize).toBe(100);
  });

  it('允许调用方隐藏默认工具栏以复用业务自定义工具栏', () => {
    renderCrudPage({ showToolbar: false });

    expect(screen.queryByText('刷新')).toBeNull();
  });

  it('默认展示列筛选条件标签并支持关闭', () => {
    renderCrudPage();

    act(() => {
      emitFilterChanged({
        name: { filterType: 'text', type: 'contains', filter: '01' },
      });
    });

    expect(screen.queryByText('名称: 包含 01')).not.toBeNull();
  });

  it('允许调用方关闭列筛选条件标签', () => {
    renderCrudPage({ showFilterTags: false });

    act(() => {
      emitFilterChanged({
        name: { filterType: 'text', type: 'contains', filter: '01' },
      });
    });

    expect(screen.queryByText('名称: 包含 01')).toBeNull();
  });

  it('将视图切换器与刷新工具栏渲染在同一行', () => {
    const { container } = renderCrudPage({
      viewSwitcher: {
        options: ['订单', '明细'],
        value: '订单',
        onChange: vi.fn(),
      },
    });

    const row = container.querySelector('[data-ag-crud-view-toolbar-row="true"]');

    expect(row).not.toBeNull();
    expect(row?.textContent).toContain('订单');
    expect(row?.textContent).toContain('明细');
    expect(row?.textContent).toContain('刷新');
  });

  it('默认给列筛选器配置应用按钮避免输入时立即查询', () => {
    renderCrudPage();

    expect(gridMockState.lastProps?.defaultColDef?.filterParams).toEqual({
      buttons: ['reset', 'apply'],
      closeOnApply: true,
    });
  });

  it('透传底层 AG Grid 参数以兼容复杂业务表格', () => {
    const getRowId = () => 'row-1';
    const pinnedBottomRowData = [{ id: '__summary__', name: '合计' }];

    renderCrudPage({
      getRowId,
      loading: true,
      pinnedBottomRowData,
      suppressNoRowsOverlay: true,
    });

    expect(gridMockState.lastProps?.getRowId).toBe(getRowId);
    expect(gridMockState.lastProps?.loading).toBe(true);
    expect(gridMockState.lastProps?.pinnedBottomRowData).toBe(pinnedBottomRowData);
    expect(gridMockState.lastProps?.suppressNoRowsOverlay).toBe(true);
  });

  it('接口返回业务错误时展示后端错误原因', () => {
    const error = new Error('Request failed');
    Object.assign(error, {
      data: { message: '计量单位不存在，无法创建物料' },
    });

    expect(getCrudFailureMessage(error, 'create')).toBe('计量单位不存在，无法创建物料');
  });
});
