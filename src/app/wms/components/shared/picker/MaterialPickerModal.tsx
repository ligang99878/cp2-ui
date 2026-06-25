/**
 * 统一物料选择器 Modal（Unified Material Picker Modal）
 *
 * 职责（Responsibility）：
 * - 通过适配器（IPickerAdapter）解耦数据源（data source），统一支持
 *   MDM 物料、WMS 本地物料、采购物料等不同后端 API
 * - 支持单选 / 多选两种模式（mode='single' | 'multiple'）
 * - 支持左侧分类树（category tree）过滤（可通过 enableCategoryFilter 关闭）
 * - 跨分页保留多选项（preserve selections across pages，via usePickerSelection）
 * - 内置 300ms 搜索防抖（debounce search input）
 *
 * 设计参考（Design reference）：
 * - 现有 PurchaseOrderLinesGrid.tsx 内联 MaterialPickerModal 的「左树右表」模式
 * - 增强：通过 adapter 解耦数据获取、通过 columns Props 解耦表格列
 *
 * 用法（Usage）示例：
 * ```tsx
 * <MaterialPickerModal<MyItem>
 *   open={open}
 *   onCancel={() => setOpen(false)}
 *   onConfirm={(items) => handlePick(items)}
 *   adapter={mdmItemAdapter}
 *   columns={columns}
 *   mode="multiple"
 *   enableCategoryFilter
 * />
 * ```
 */

import { Modal, Spin, AgGridCrudPage } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import type { TreeDataNode } from 'antd';
import { Empty, Input, Tree } from 'antd';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Key,
} from 'react';

import styles from './MaterialPickerModal.module.css';
import type {
  CategoryNode,
  IPickerAdapter,
  PickerItem,
  PickerQueryResult,
} from './types';
import { usePickerSelection, type PickerSelectionMode } from './usePickerSelection';
import type { ColDef } from '@pane/web-core';

// ============================================================================
// 常量（Constants）
// ============================================================================

/** 「全部」虚拟根节点 key（Virtual "All" root node key） */
const ALL_CATEGORY_KEY = '__ALL__';

/** 默认分页大小（Default page size） */
const DEFAULT_PAGE_SIZE = 50;

/** 搜索防抖延迟毫秒（Search debounce delay in ms） */
const SEARCH_DEBOUNCE_MS = 300;

/** 启用分类树时的默认 Modal 宽度（Default modal width when category tree enabled） */
const MODAL_WIDTH_WITH_TREE = 900;

/** 关闭分类树时的默认 Modal 宽度（Default modal width when category tree disabled） */
const MODAL_WIDTH_WITHOUT_TREE = 680;

// ============================================================================
// 工具函数（Utilities）
// ============================================================================

/**
 * 将扁平分类列表构建为 antd Tree 数据节点（Build flat list into Tree data）。
 *
 * 顶部追加「全部」虚拟根节点（virtual "All" root），点击该节点清空 categoryId 过滤。
 */
function buildCategoryTree(categories: CategoryNode[]): TreeDataNode[] {
  // 按 parentId 分组（Group by parentId）
  const byParent = new Map<string | null, CategoryNode[]>();
  for (const cat of categories) {
    const arr = byParent.get(cat.parentId) ?? [];
    arr.push(cat);
    byParent.set(cat.parentId, arr);
  }
  // 每组按 sortOrder 升序（Sort each group by sortOrder asc）
  for (const arr of byParent.values()) {
    arr.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }
  const buildNode = (cat: CategoryNode): TreeDataNode => ({
    key: cat.id,
    title: cat.name,
    children: (byParent.get(cat.id) ?? []).map(buildNode),
  });
  const roots = byParent.get(null) ?? [];
  return [
    {
      key: ALL_CATEGORY_KEY,
      title: '全部',
      children: roots.map(buildNode),
    },
  ];
}

// ============================================================================
// Props
// ============================================================================

/**
 * MaterialPickerModal 组件 Props（Component Props）
 *
 * @typeParam T 物料对象类型（须扩展 PickerItem）
 */
export interface MaterialPickerModalProps<T extends PickerItem> {
  /** 是否打开（Modal open state） */
  open: boolean;
  /** 取消回调（Cancel callback） */
  onCancel: () => void;
  /** 确认回调（Confirm callback with picked items） */
  onConfirm: (items: T[]) => void;
  /** 数据源适配器（Data source adapter） */
  adapter: IPickerAdapter<T>;
  /** 表格列定义（Table columns，由调用方决定显示哪些字段） */
  columns: ColDef<T>[];

  /** 选择模式（Selection mode），默认 'multiple' */
  mode?: PickerSelectionMode;
  /** 是否显示左侧分类树（Whether to show category tree），默认 true */
  enableCategoryFilter?: boolean;
  /** 已存在的物料 ID（禁止重复选择，Already-picked ids to disable in checkbox） */
  excludeIds?: string[];

  /** Modal 标题（Modal title），默认「选择物料」 */
  title?: string;
  /** 搜索框占位（Search placeholder），默认「搜索物料编码或名称」 */
  searchPlaceholder?: string;
  /** 自定义 Modal 宽度（Custom modal width），不传则按 enableCategoryFilter 自动选择 */
  width?: number;
  /** 分页大小（Page size），默认 50 */
  pageSize?: number;
}

// ============================================================================
// 组件实现（Component）
// ============================================================================

/**
 * MaterialPickerModal — 统一物料选择器（左树右表）
 *
 * 内部协调分类树 / 物料列表 / 搜索 / 分页 / 多选等多组状态，
 * 后续如需可进一步拆分为子 hooks。
 */
function MaterialPickerModalInner<T extends PickerItem>(
  props: MaterialPickerModalProps<T>,
): React.ReactElement {
  const {
    open,
    onCancel,
    onConfirm,
    adapter,
    columns,
    mode = 'multiple',
    enableCategoryFilter = true,
    excludeIds,
    title = '选择物料',
    searchPlaceholder = '搜索物料编码或名称',
    width,
    pageSize = DEFAULT_PAGE_SIZE,
  } = props;

  // 是否真正显示分类树（Effective: 既要 enableCategoryFilter 为 true，
  // 也要 adapter 实现了 getCategories）
  const categoryFilterEnabled = enableCategoryFilter && Boolean(adapter.getCategories);

  // ── 内部状态（Internal state） ──
  const [selectedCategoryKey, setSelectedCategoryKey] =
    useState<string>(ALL_CATEGORY_KEY);
  const [keyword, setKeyword] = useState<string>('');
  const [keywordInput, setKeywordInput] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // 多选状态管理（Selection state）
  const selection = usePickerSelection<T>({ mode, excludeIds });

  // 防抖定时器引用（Debounce timer ref）
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 重置内部状态（Reset internal state, 用于 Modal 关闭/取消）
  const resetState = useCallback(() => {
    setSelectedCategoryKey(ALL_CATEGORY_KEY);
    setKeyword('');
    setKeywordInput('');
    setPage(1);
    selection.clear();
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, [selection]);

  // 卸载（unmount）时清理定时器
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, []);

  // ── 分类树查询（Categories query，仅 Modal 打开 + 启用分类过滤时执行） ──
  const { data: categories, isLoading: categoryLoading } = useQuery<CategoryNode[]>({
    queryKey: ['picker', adapter.cacheKey, 'categories'] as const,
    queryFn: async () => {
      // adapter.getCategories 已通过 categoryFilterEnabled 校验
      const result = await adapter.getCategories!();
      return Array.isArray(result) ? result : [];
    },
    enabled: open && categoryFilterEnabled,
    staleTime: 60_000,
  });

  // ── 物料列表查询（Items query，跟随分类/关键字/分页变化） ──
  const { data: itemListData, isFetching: itemLoading } = useQuery<PickerQueryResult<T>>({
    queryKey: [
      'picker',
      adapter.cacheKey,
      'items',
      selectedCategoryKey,
      keyword,
      page,
      pageSize,
    ] as const,
    queryFn: async () => {
      const result = await adapter.queryItems({
        categoryId:
          selectedCategoryKey === ALL_CATEGORY_KEY ? undefined : selectedCategoryKey,
        keyword: keyword.trim() || undefined,
        page,
        pageSize,
      });
      return {
        data: Array.isArray(result?.data) ? result.data : [],
        total: typeof result?.total === 'number' ? result.total : 0,
      };
    },
    enabled: open,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  const items = itemListData?.data ?? [];
  const total = itemListData?.total ?? 0;

  // ── 分类树数据（Tree data） ──
  const treeData = useMemo<TreeDataNode[]>(
    () => (categories ? buildCategoryTree(categories) : []),
    [categories],
  );

  // ── 分类节点选择（Tree node select handler） ──
  const handleTreeSelect = useCallback((keys: Key[]) => {
    if (keys.length === 0) return;
    setSelectedCategoryKey(String(keys[0]));
    setPage(1); // 切换分类时回到第 1 页（Reset page to 1 on category change）
  }, []);

  // ── 搜索框变更（Debounced search input change） ──
  const handleSearchInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      setKeywordInput(next);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setKeyword(next);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [],
  );

  // ── AG Grid 勾选变更（AG Grid row selection handler） ──
  const handleGridSelectionChanged = useCallback(
    (event: { api: { getSelectedRows: () => T[] } }) => {
      const selectedRows = event.api.getSelectedRows();
      const selectedIds = new Set(selectedRows.map((row) => adapter.getRowKey(row)));
      selection.selectAll(selectedRows);
      selection.deselectAll(
        items
          .filter((item) => !selectedIds.has(adapter.getRowKey(item)))
          .map((item) => adapter.getRowKey(item)),
      );
    },
    [adapter, items, selection],
  );

  // ── 取消（Cancel handler） ──
  const handleCancel = useCallback(() => {
    resetState();
    onCancel();
  }, [resetState, onCancel]);

  // ── 确认（Confirm handler） ──
  const handleOk = useCallback(() => {
    const picked = selection.selectedArray;
    if (picked.length === 0) {
      handleCancel();
      return;
    }
    onConfirm(Array.from(picked));
    resetState();
  }, [selection.selectedArray, onConfirm, handleCancel, resetState]);

  // ── 计算 Modal 宽度（Resolve modal width） ──
  const resolvedWidth =
    width ??
    (categoryFilterEnabled ? MODAL_WIDTH_WITH_TREE : MODAL_WIDTH_WITHOUT_TREE);

  // ── 计算确认按钮文案（Resolve OK button text） ──
  const okText =
    mode === 'multiple'
      ? `确认添加(${selection.selectedCount})`
      : '确认';

  // ── 行 key 提取器（Row key resolver） ──
  const rowKey = useCallback((record: T) => adapter.getRowKey(record), [adapter]);

  return (
    <Modal
      title={title}
      open={open}
      onCancel={handleCancel}
      onOk={handleOk}
      okText={okText}
      cancelText="取消"
      width={resolvedWidth}
      destroyOnHidden
      okButtonProps={{ disabled: selection.selectedCount === 0 }}
    >
      <div className={styles.layout}>
        {/* 左侧：分类树（Left: category tree） */}
        {categoryFilterEnabled && (
          <div className={styles.categoryPanel}>
            <div className={styles.categoryTitle}>物料分类</div>
            <Spin spinning={categoryLoading} size="small">
              {treeData.length === 0 && !categoryLoading ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="暂无分类"
                />
              ) : (
                <Tree
                  treeData={treeData}
                  defaultExpandedKeys={[ALL_CATEGORY_KEY]}
                  selectedKeys={[selectedCategoryKey]}
                  onSelect={handleTreeSelect}
                />
              )}
            </Spin>
          </div>
        )}

        {/* 右侧：搜索 + 物料列表（Right: search + items table） */}
        <div className={styles.contentPanel}>
          <Input.Search
            placeholder={searchPlaceholder}
            value={keywordInput}
            onChange={handleSearchInputChange}
            allowClear
            className={styles.searchInput}
          />
          <div className={styles.tableWrapper}>
            <AgGridCrudPage
              rowData={items}
              columnDefs={columns}
              getRowId={(params) => String(params.data?.rowKey)}
              autoHeight
              rowSelection={{ mode: mode === 'single' ? 'singleRow' : 'multiRow' }}
              onSelectionChanged={handleGridSelectionChanged}
              isRowSelectable={(node) => !node.data || !selection.isDisabled(adapter.getRowKey(node.data))}
              loading={itemLoading}
              showToolbar={false}
            />
          </div>
          <div className={styles.footerHint}>已选 {selection.selectedCount} 项</div>
        </div>
      </div>
    </Modal>
  );
}

/**
 * MaterialPickerModal — 默认导出（泛型函数组件 generic function component）
 *
 * 因 TypeScript 不支持在 default export 直接保留泛型函数声明，故包一层声明。
 */
const MaterialPickerModal = MaterialPickerModalInner as <T extends PickerItem>(
  props: MaterialPickerModalProps<T>,
) => React.ReactElement;

export default MaterialPickerModal;
