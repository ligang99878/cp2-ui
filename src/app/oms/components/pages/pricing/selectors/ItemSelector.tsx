/**
 * 物料选择器组件（Item Selector Component）
 *
 * 远程搜索 + 防抖，用于在定价模块中选取物料。
 * 可选开启分类过滤（enableCategoryFilter），顶部追加 TreeSelect 按分类筛选。
 */
import { Space, Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Select, TreeSelect } from 'antd';
import { useCallback, useMemo, useRef, useState } from 'react';

import { fetchMaterialOptions, fetchMaterialCategories } from '../../../../services/pricing-api';
import type { MaterialOptionItem, MaterialCategorySummary } from '../../../../services/pricing-api';

import styles from './ItemSelector.module.css';

/** 选中物料的附加信息（Selected item option info） */
type ItemOptionInfo = {
  code: string;
  name: string;
};

/** 物料选择器属性（Item Selector Props） */
type ItemSelectorProps = {
  value?: string;
  onChange?: (value: string, option?: ItemOptionInfo) => void;
  disabled?: boolean;
  placeholder?: string;
  allowClear?: boolean;
  /** 分类 ID 过滤（Category ID filter） */
  categoryId?: string;
  /** 启用分类过滤（Enable category filter TreeSelect） */
  enableCategoryFilter?: boolean;
};

/** 防抖延迟毫秒数（Debounce delay in ms） */
const DEBOUNCE_MS = 300;

/** 分类树节点类型（Category tree node type for TreeSelect） */
interface CategoryTreeNode {
  title: string;
  value: string;
  children?: CategoryTreeNode[];
}

/**
 * 递归转换分类树为 TreeSelect 数据节点（Convert category tree to TreeSelect data nodes）
 */
function buildCategoryTreeData(
  categories: MaterialCategorySummary[],
): CategoryTreeNode[] {
  return categories.map((cat) => ({
    title: `[${cat.code}] ${cat.name}`,
    value: cat.id,
    children: cat.children ? buildCategoryTreeData(cat.children) : undefined,
  }));
}

export default function ItemSelector({
  value,
  onChange,
  disabled = false,
  placeholder: _placeholder = '请选择物料（Select material）',
  allowClear: _allowClear = true,
  categoryId: externalCategoryId,
  enableCategoryFilter = false,
}: ItemSelectorProps) {
  /** 搜索关键词（Search keyword state） */
  const [keyword, setKeyword] = useState('');
  /** 防抖定时器引用（Debounce timer ref） */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 内部分类筛选 ID（Internal category filter ID） */
  const [internalCategoryId, setInternalCategoryId] = useState<string | undefined>(undefined);

  /** 最终生效的分类 ID（Effective category ID）：外部传入优先 */
  const effectiveCategoryId = externalCategoryId ?? internalCategoryId;

  /** 分类树查询（Category tree query）—— 仅在开启分类过滤时发起 */
  const { data: categoryTree } = useQuery({
    queryKey: ['pricing', 'options', 'material-categories'] as const,
    queryFn: fetchMaterialCategories,
    staleTime: 60_000,
    enabled: enableCategoryFilter,
  });

  /** 物料列表查询（Material list query） */
  const { data, isLoading } = useQuery({
    queryKey: ['pricing', 'options', 'materials', keyword, effectiveCategoryId] as const,
    queryFn: () => fetchMaterialOptions({ keyword, categoryId: effectiveCategoryId, pageSize: 50 }),
    staleTime: 30_000,
  });

  /** 远程搜索防抖处理（Debounced remote search handler） */
  const handleSearch = useCallback((searchVal: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setKeyword(searchVal);
    }, DEBOUNCE_MS);
  }, []);

  /** 选中值变更处理（Selection change handler） */
  const handleChange = useCallback(
    (selectedValue: string) => {
      if (!onChange) return;
      const items = data?.data ?? [];
      const matched = items.find((item: MaterialOptionItem) => item.id === selectedValue);
      onChange(selectedValue, matched ? { code: matched.code, name: matched.name } : undefined);
    },
    [onChange, data],
  );

  /** 清空处理（Clear handler） */
  const handleClear = useCallback(() => {
    if (onChange) {
      onChange('', undefined);
    }
  }, [onChange]);

  /** 构建选项列表（Build select options） */
  const options = (data?.data ?? []).map((item: MaterialOptionItem) => ({
    label: `[${item.code}] ${item.name}`,
    value: item.id,
  }));

  /** 分类树数据（Category tree data for TreeSelect） */
  const treeData = useMemo(
    () => (categoryTree ? buildCategoryTreeData(categoryTree) : []),
    [categoryTree],
  );

  /** 分类选择变更处理（Category selection change handler） */
  const handleCategoryChange = useCallback((catId: string | undefined) => {
    setInternalCategoryId(catId || undefined);
  }, []);

  /** 物料下拉控件（Material select control） */
  const selectNode = (
    <Select
      value={value || undefined}
      showSearch={{
        filterOption: false,
        onSearch: handleSearch,
      }}
      onChange={handleChange}
      onClear={handleClear}
      loading={isLoading}
      options={options}
      notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据（No data）'}
      style={enableCategoryFilter ? { flex: 1 } : undefined}
    />
  );

  /* 开启分类过滤时，在同行左侧增加 TreeSelect */
  if (enableCategoryFilter) {
    return (
      <Space.Compact className={styles.flexLayout}>
        <TreeSelect
          value={internalCategoryId}
          onChange={handleCategoryChange}
          treeData={treeData}
          placeholder="分类筛选（Category）"
          allowClear
          showSearch={{
            treeNodeFilterProp: 'title',
          }}
          className={styles.categoryTreeSelect}
          size="small"
          disabled={disabled}
        />
        {selectNode}
      </Space.Compact>
    );
  }

  return selectNode;
}
