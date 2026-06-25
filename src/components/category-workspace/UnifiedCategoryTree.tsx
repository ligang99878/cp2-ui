/**
 * UnifiedCategoryTree — 统一分类树面板
 *
 * 整合物料分类 + 工序分类于同一棵树中，支持 Tab 过滤（物料 | 工序 | 全部），
 * 顶部带搜索框。子分类旁显示蓝色圆点表示"有继承属性"。
 * 底部「新建分类」按钮支持快速创建物料/工序分类。
 */

import { DeleteOutlined, EditOutlined, FolderOpenOutlined, FolderOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { App, Button, Input, Popconfirm, Select, Spin, Tooltip, Tree } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import styles from './UnifiedCategoryTree.module.css';

import type { AntdTreeDataNode } from '@/utils/category-tree';
import { buildAntdTreeData } from '@/utils/category-tree';

// ── Types ────────────────────────────────────────────────────────────

export type TreeGroupTab = 'measurement' | 'material' | 'operation' | 'all';

export interface CategoryItem {
  id: string;
  name: string;
  parentId: string | null;
  /** 该分类上绑定的本级属性数 */
  attributeCount?: number;
  /** 该分类从父级继承的属性数 */
  inheritedAttributeCount?: number;
}

export interface UnifiedCategoryTreeProps {
  /** 物料分类列表 */
  materialCategories: CategoryItem[];
  /** 工序分类列表 */
  operationCategories: CategoryItem[];
  /** 当前选中的分类 ID */
  selectedCategoryId: string | null;
  /** 选中分类回调 */
  onSelect: (categoryId: string, type: 'material' | 'operation') => void;
  /** 加载中 */
  loading?: boolean;
  /** 添加分类回调 */
  onAddCategory?: (name: string, type: 'material' | 'operation', parentId: string | null) => void;
  /** 重命名分类回调 */
  onRenameCategory?: (categoryId: string, type: 'material' | 'operation', newName: string) => void;
  /** 删除分类回调 */
  onDeleteCategory?: (categoryId: string, type: 'material' | 'operation') => void;
  /** 受控（controlled）：当前激活的左侧 Tab（如「度量 | 物料 | 工序 | 全部」） */
  activeTab?: TreeGroupTab;
  /** Tab 切换回调 */
  onTabChange?: (tab: TreeGroupTab) => void;
  /** 隐藏 Tab 头（hideTabHeader）：仅展示 activeTab 指定域的分类树，不呈现上方 Tab 切换条 */
  hideTabHeader?: boolean;
}

// ── Component ────────────────────────────────────────────────────────

export function UnifiedCategoryTree({
  materialCategories,
  operationCategories,
  selectedCategoryId,
  onSelect,
  loading,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  activeTab: activeTabProp,
  onTabChange,
  hideTabHeader = false,
}: UnifiedCategoryTreeProps) {
  // 支持受控（controlled）/ 非受控（uncontrolled）双模式：父组件传入 activeTab 时优先使用。
  const [internalActiveTab, setInternalActiveTab] = useState<TreeGroupTab>('material');
  const activeTab = activeTabProp ?? internalActiveTab;
  const setActiveTab = useCallback(
    (tab: TreeGroupTab) => {
      if (activeTabProp === undefined) {
        setInternalActiveTab(tab);
      }
      onTabChange?.(tab);
    },
    [activeTabProp, onTabChange],
  );
  const [searchText, setSearchText] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  // 行内重命名状态：editingId 记录当前被编辑的分类 ID，editingValue 为输入框实时值
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  // editingValueRef：避免 onPressEnter / onBlur 闭包读到过期 state
  const editingValueRef = useRef('');
  editingValueRef.current = editingValue;

  // Build tree data based on active tab
  const { treeData, categoryTypeMap } = useMemo(() => {
    const typeMap = new Map<string, 'material' | 'operation'>();
    materialCategories.forEach((c) => typeMap.set(c.id, 'material'));
    operationCategories.forEach((c) => typeMap.set(c.id, 'operation'));

    let items: CategoryItem[];
    if (activeTab === 'material') items = materialCategories;
    else if (activeTab === 'operation') items = operationCategories;
    else if (activeTab === 'all') items = [...materialCategories, ...operationCategories];
    else items = []; // measurement（度量）：无分类树，由右侧 MeasurementWorkspace 渲染

    const tree = buildAntdTreeData(items);
    return { treeData: tree, categoryTypeMap: typeMap };
  }, [materialCategories, operationCategories, activeTab]);

  // Pre-compute lookup map for O(1) access in titleRender
  const categoryLookup = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    for (const c of materialCategories) map.set(c.id, c);
    for (const c of operationCategories) map.set(c.id, c);
    return map;
  }, [materialCategories, operationCategories]);

  // Search filter
  const filteredTreeData = useMemo(() => {
    if (!searchText.trim()) return treeData;
    const keyword = searchText.trim().toLowerCase();
    return filterTree(treeData, keyword);
  }, [treeData, searchText]);

  // Auto-expand to second level on tab switch (side effect → useEffect)
  useEffect(() => {
    const keys: string[] = [];
    for (const node of treeData) {
      keys.push(node.key);
      if (node.children) {
        for (const child of node.children) {
          keys.push(child.key);
        }
      }
    }
    setExpandedKeys(keys);
  }, [activeTab, treeData]);

  // 启动行内重命名：仅记录状态，不会触发分类选中（stopPropagation 由 titleRender 内负责）
  const startRename = useCallback((cat: CategoryItem) => {
    setEditingId(cat.id);
    setEditingValue(cat.name);
  }, []);

  const cancelRename = useCallback(() => {
    setEditingId(null);
    setEditingValue('');
  }, []);

  const commitRename = useCallback(
    (cat: CategoryItem) => {
      const next = editingValueRef.current.trim();
      if (!next || next === cat.name) {
        cancelRename();
        return;
      }
      const type = categoryTypeMap.get(cat.id) ?? 'material';
      onRenameCategory?.(cat.id, type, next);
      cancelRename();
    },
    [categoryTypeMap, onRenameCategory, cancelRename],
  );

  const handleDelete = useCallback(
    (cat: CategoryItem) => {
      const type = categoryTypeMap.get(cat.id) ?? 'material';
      onDeleteCategory?.(cat.id, type);
    },
    [categoryTypeMap, onDeleteCategory],
  );

  // Title renderer with inheritance indicator (O(1) lookup via Map)
  // 注：文件夹图标（FolderOutlined / FolderOpenOutlined）在 titleRender 中渲染，
  // 叶子节点不渲染自定义圆点，依赖 Ant Design Tree showLine 的连接线展示层级关系。
  // 避免 Ant Design Tree 内置 .ant-tree-iconEle 容器与 .ant-tree-title 形成兄弟元素垂直排列导致的圆点错位。
  const titleRender = useCallback(
    (nodeData: AntdTreeDataNode) => {
      const cat = categoryLookup.get(nodeData.key as string);
      const inheritedCount = cat?.inheritedAttributeCount ?? 0;
      const isExpanded = expandedKeys.includes(nodeData.key as string);
      const isEditing = editingId === (nodeData.key as string);
      const canEdit = !!onRenameCategory && !!cat;
      const canDelete = !!onDeleteCategory && !!cat;

      return (
        <span className={styles.tree__nodeLabel}>
          {isExpanded ? (
            <FolderOpenOutlined className={styles.tree__folderIcon} />
          ) : (
            <FolderOutlined className={styles.tree__folderIcon} />
          )}
          <span className={styles.tree__nodeRow}>
          {isEditing && cat ? (
            <Input
              size="small"
              autoFocus
              value={editingValue}
              onChange={(e) => setEditingValue(e.target.value)}
              onPressEnter={(e) => {
                e.stopPropagation();
                commitRename(cat);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  cancelRename();
                }
              }}
              onBlur={() => commitRename(cat)}
              onClick={(e) => e.stopPropagation()}
              className={styles.tree__editInput}
            />
          ) : (
            <>
              <span className={styles.tree__nodeName}>{nodeData.title as string}</span>
              {inheritedCount > 0 ? (
                <span className={styles.tree__inheritDot} title={`继承 ${inheritedCount} 个属性`} />
              ) : null}
              {(cat?.attributeCount ?? 0) > 0 ? (
                <span className={styles.tree__attrBadge}>{cat!.attributeCount}</span>
              ) : null}
              {(canEdit || canDelete) && cat ? (
                <span className={styles.tree__nodeActions} onClick={(e) => e.stopPropagation()}>
                  {canEdit ? (
                    <Tooltip title="重命名">
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        className={styles.tree__nodeActionBtn}
                        aria-label={`重命名 ${cat.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          startRename(cat);
                        }}
                      />
                    </Tooltip>
                  ) : null}
                  {canDelete ? (
                    <Popconfirm
                      title="删除分类"
                      description={`确定删除「${cat.name}」及其下属数据？`}
                      okText="删除"
                      cancelText="取消"
                      okButtonProps={{ danger: true }}
                      onConfirm={(e) => {
                        e?.stopPropagation();
                        handleDelete(cat);
                      }}
                      onCancel={(e) => e?.stopPropagation()}
                    >
                      <Tooltip title="删除">
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          className={styles.tree__nodeActionBtn}
                          aria-label={`删除 ${cat.name}`}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </Tooltip>
                    </Popconfirm>
                  ) : null}
                </span>
              ) : null}
            </>
          )}
          </span>
        </span>
      );
    },
    [categoryLookup, expandedKeys, editingId, editingValue, onRenameCategory, onDeleteCategory, commitRename, cancelRename, startRename, handleDelete],
  );

  const handleSelect = useCallback(
    (selectedKeys: React.Key[]) => {
      if (selectedKeys.length > 0) {
        const key = selectedKeys[0] as string;
        const type = categoryTypeMap.get(key) ?? 'material';
        onSelect(key, type);
      }
    },
    [categoryTypeMap, onSelect],
  );

  // Tab switching with keyboard support
  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent, tab: TreeGroupTab) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setActiveTab(tab);
      }
    },
    [setActiveTab],
  );

  // "新建分类" button handler — 支持选择创建位置（顶级 / 子级 / 同级）
  const { modal } = App.useApp();

  const handleAddCategory = useCallback(() => {
    if (!onAddCategory) return;
    const type: 'material' | 'operation' = activeTab === 'operation' ? 'operation' : 'material';
    const typeLabel = type === 'material' ? '物料分类' : '工序分类';

    // 判断当前选中节点是否与目标类型一致
    const selectedCat = selectedCategoryId ? categoryLookup.get(selectedCategoryId) : undefined;
    const isSameType = selectedCat && categoryTypeMap.get(selectedCategoryId!) === type;

    // 构建位置选项
    type ParentOption = { label: string; value: string };
    const parentOptions: ParentOption[] = [
      { label: '顶级分类（根节点）', value: '__ROOT__' },
    ];

    let defaultParentValue = '__ROOT__';

    if (isSameType && selectedCat) {
      parentOptions.push({
        label: `「${selectedCat.name}」的子分类`,
        value: selectedCategoryId!,
      });
      if (selectedCat.parentId) {
        const parentCat = categoryLookup.get(selectedCat.parentId);
        parentOptions.push({
          label: `与「${selectedCat.name}」同级（在「${parentCat?.name ?? ''}」下）`,
          value: `__SIBLING__${selectedCat.parentId}`,
        });
      }
      // 默认选「子分类」
      defaultParentValue = selectedCategoryId!;
    }

    let inputValue = '';
    let parentValue = defaultParentValue;

    modal.confirm({
      title: `新建${typeLabel}`,
      content: (
        <div className={styles.tree__modalContent}>
          <Input
            placeholder={`请输入${typeLabel}名称`}
            onChange={(e) => { inputValue = e.target.value; }}
            autoFocus
          />
          {parentOptions.length > 1 ? (
            <Select
              className={styles.tree__modalSelect}
              defaultValue={defaultParentValue}
              options={parentOptions}
              onChange={(val: string) => { parentValue = val; }}
              size="small"
              popupMatchSelectWidth={false}
            />
          ) : (
            <div className={styles.tree__modalHint}>将创建为顶级分类</div>
          )}
        </div>
      ),
      okText: '创建',
      cancelText: '取消',
      onOk: () => {
        const trimmed = inputValue.trim();
        if (!trimmed) return Promise.reject();
        // 解析 parentValue → 实际 parentId
        let resolvedParentId: string | null;
        if (parentValue === '__ROOT__') {
          resolvedParentId = null;
        } else if (parentValue.startsWith('__SIBLING__')) {
          resolvedParentId = parentValue.slice('__SIBLING__'.length);
        } else {
          resolvedParentId = parentValue;
        }
        onAddCategory(trimmed, type, resolvedParentId);
        return Promise.resolve();
      },
    });
  }, [activeTab, selectedCategoryId, categoryTypeMap, categoryLookup, onAddCategory, modal]);

  return (
    <div className={styles.tree}>
      <div className={styles.tree__header}>
        <Input
          prefix={<SearchOutlined />}
          placeholder="搜索分类..."
          size="small"
          allowClear
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className={styles.tree__search}
          aria-label="搜索分类"
        />
      </div>

      {!hideTabHeader ? (
        <div className={styles.tree__tabs} role="tablist" aria-label="分类类型筛选">
          {(['measurement', 'material', 'operation', 'all'] as const).map((tab) => (
            <div
              key={tab}
              className={`${styles.tree__tab} ${activeTab === tab ? styles['tree__tab--active'] : ''}`}
              onClick={() => setActiveTab(tab)}
              onKeyDown={(e) => handleTabKeyDown(e, tab)}
              role="tab"
              tabIndex={0}
              aria-selected={activeTab === tab}
            >
              {tab === 'measurement'
                ? '度量'
                : tab === 'material'
                  ? '物料'
                  : tab === 'operation'
                    ? '工序'
                    : '全部'}
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles.tree__body}>
        {activeTab === 'measurement' ? (
          <div className={styles.tree__measurementHint}>
            度量体系（计量单位 + 单位换算）为扁平数据，请在右侧编辑区直接维护。
          </div>
        ) : (
        <Spin spinning={!!loading} size="small">
          <Tree
            treeData={filteredTreeData}
            selectedKeys={selectedCategoryId ? [selectedCategoryId] : []}
            expandedKeys={expandedKeys}
            onExpand={(keys) => setExpandedKeys(keys as string[])}
            onSelect={handleSelect}
            titleRender={titleRender}
            showLine={{ showLeafIcon: false }}
          />
        </Spin>
        )}
      </div>

      {/* 新建分类按钮（度量 Tab 下不展示） */}
      {onAddCategory && activeTab !== 'measurement' ? (
        <div className={styles.tree__footer}>
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            size="small"
            block
            onClick={handleAddCategory}
          >
            新建分类
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// ── Helper: filter tree by keyword ───────────────────────────────────

function filterTree(tree: AntdTreeDataNode[], keyword: string): AntdTreeDataNode[] {
  const result: AntdTreeDataNode[] = [];
  for (const node of tree) {
    const titleStr = (node.title as string).toLowerCase();
    const children = node.children ? filterTree(node.children, keyword) : [];
    if (children.length > 0) {
      // 子节点有匹配的：只展示匹配的子节点
      result.push({ ...node, children });
    } else if (titleStr.includes(keyword)) {
      // 当前节点匹配但子节点无匹配：只展示当前节点（不展示子节点）
      result.push({ ...node, children: [] });
    }
  }
  return result;
}
