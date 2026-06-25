import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Spin, Tag, useIsPlatformUser, useSiteConfig, useTabStore, Modal, PaneSidebar, PaneSplitCard } from '@pane/web-core';
import { EQUIPMENT_META } from '@pane-mdg/shared';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Tree, TreeSelect, Button, App, Empty, Form, InputNumber, Input, Switch } from 'antd';
import type { ICellRendererParams } from '@pane/web-core';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import { queryKeys } from '../../hooks/query-keys';
import { navTreeIcon } from '../shared/NavTreeIcon';
import { useEntityActions } from '../shared/useEntityActions';

import styles from './EquipmentsPage.module.css';

// Equipment list row type
type EquipmentRow = { id?: string | number } & Record<string, unknown>;

/** Category node returned by GET /external/v1/categories/equipments */
type CategoryNode = {
  id: string;
  code: string | null;
  name: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
};

interface TreeDataNode {
  key: string;
  title: string;
  children?: TreeDataNode[];
  isLeaf?: boolean;
}

/** Build nested tree from flat category list */
function buildTree(items: CategoryNode[]): TreeDataNode[] {
  const map = new Map<string, TreeDataNode>();
  const roots: TreeDataNode[] = [];

  for (const item of items) {
    map.set(item.id, { key: item.id, title: item.name, children: [] });
  }

  for (const item of items) {
    const node = map.get(item.id)!;
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }

  const cleanTree = (nodes: TreeDataNode[]): TreeDataNode[] =>
    nodes.map((n) => {
      if (!n.children || n.children.length === 0) {
        return { key: n.key, title: n.title, isLeaf: true };
      }
      return { ...n, children: cleanTree(n.children) };
    });

  return cleanTree(roots);
}

/** Collect all descendant category IDs (including self) */
function collectDescendantIds(nodeId: string, items: CategoryNode[]): string[] {
  const childMap = new Map<string, string[]>();
  for (const item of items) {
    if (item.parentId) {
      const children = childMap.get(item.parentId) ?? [];
      children.push(item.id);
      childMap.set(item.parentId, children);
    }
  }

  const result: string[] = [];
  const stack = [nodeId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    result.push(current);
    const children = childMap.get(current);
    if (children) {
      stack.push(...children);
    }
  }
  return result;
}

/* ================================================================
 *  EquipmentsPage — 设备（左侧分类分组 + 右侧列表）
 * ================================================================ */
 
const EquipmentsPage: React.FC = () => {

  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);

  // 平台只提供数据包，租户自治：租户用户对自有数据享有完整权限。
  const isPlatformUser = useIsPlatformUser();
  const isTenantMode = !isPlatformUser;
  const canManageCategories = true;

  /* ================================================================
   *  Category sidebar state & data（分类侧栏）
   * ================================================================ */
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Category drawer（分类抽屉）
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [categoryDrawerMode, setCategoryDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingCategory, setEditingCategory] = useState<CategoryNode | null>(null);
  const [categoryForm] = Form.useForm();

  // Category publish actions（分类发布操作）
  const {
    modalElements: categoryModalElements,
    refreshTrigger: categoryRefreshTrigger,
    refresh: refreshCategories,
    handleDeleteWithCheck: handleCategoryDeleteWithCheck,
  } = useEntityActions({
    apiEndpoint: '/api/equipment-types',
    entityLabel: '设备分类',
    includeStandardActions: false,
  });

  // Fetch all equipment types（查询全部设备类型）
  const { data: allCategoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: queryKeys.equipmentType.allFlat(categoryRefreshTrigger),
    queryFn: async () => {
      const res = await apiClient.get('/external/v1/categories/equipments');
      return res.data as CategoryNode[];
    },
  });

  const allCategories = useMemo(() => {
    const raw = Array.isArray(allCategoriesData) ? allCategoriesData : [];
    return [...raw].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [allCategoriesData]);

  // ── Tree state & data（树形状态） ──
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);
  const hasTreeInitialized = useRef(false);

  const treeData = useMemo(() => buildTree(allCategories), [allCategories]);

  // Auto-expand all L1 nodes on first load（首次加载自动展开 L1）
  useEffect(() => {
    if (allCategories.length > 0 && !hasTreeInitialized.current) {
      hasTreeInitialized.current = true;
      const l1Ids = allCategories
        .filter((c) => !c.parentId)
        .map((c) => c.id);
      setExpandedKeys(l1Ids);
    }
  }, [allCategories]);

  const handleTreeSelect = useCallback((keys: React.Key[]) => {
    const key = keys[0] as string | undefined;
    setSelectedCategoryId(key ?? null);
  }, []);

  const handleTreeExpand = useCallback((keys: React.Key[]) => {
    setExpandedKeys(keys);
  }, []);

  // Category drawer handlers（分类抽屉操作）
  const openCategoryCreate = useCallback(() => {
    categoryForm.resetFields();
    categoryForm.setFieldsValue({
      parentId: selectedCategoryId ?? undefined,
      sortOrder: allCategories.length * 10,
      isActive: true,
    });
    setCategoryDrawerMode('create');
    setEditingCategory(null);
    setCategoryDrawerOpen(true);
  }, [categoryForm, allCategories.length, selectedCategoryId]);

  const openCategoryEdit = useCallback((category: CategoryNode) => {
    categoryForm.resetFields();
    categoryForm.setFieldsValue({
      code: category.code ?? '',
      name: category.name,
      parentId: category.parentId,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    });
    setCategoryDrawerMode('edit');
    setEditingCategory(category);
    setCategoryDrawerOpen(true);
  }, [categoryForm]);

  // Category mutations（分类 CRUD）
  const createCategoryMutation = useMutation({
    mutationFn: async (values: EquipmentRow): Promise<{ id?: string }> => {
      const res = await apiClient.post('/api/equipment-types', values);
      return res.data?.data ?? res.data;
    },
    onSuccess: (data, variables) => {
      message.success('分类创建成功');
      setCategoryDrawerOpen(false);
      refreshCategories();
      if (data?.id) {
        setSelectedCategoryId(data.id as string);
        const parentId = variables?.parentId as string | undefined;
        if (parentId) {
          setExpandedKeys((prev) => prev.includes(parentId) ? prev : [...prev, parentId]);
        }
      }
    },
    onError: (err: Error & { data?: { message?: string } }) => { message.error(err?.data?.message || '创建失败'); },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, ...values }: EquipmentRow) => {
      const res = await apiClient.patch(`/api/equipment-types/${id}`, values);
      return res.data;
    },
    onSuccess: () => {
      message.success('分类更新成功');
      setCategoryDrawerOpen(false);
      refreshCategories();
    },
    onError: (err: Error & { data?: { message?: string } }) => { message.error(err?.data?.message || '更新失败'); },
  });

  const handleCategorySubmit = useCallback(async () => {
    try {
      const values = await categoryForm.validateFields();
      if (categoryDrawerMode === 'create') {
        createCategoryMutation.mutate(values);
      } else if (editingCategory) {
        updateCategoryMutation.mutate({ id: editingCategory.id, ...values });
      }
    } catch {
      // validation error
    }
  }, [categoryForm, categoryDrawerMode, editingCategory, createCategoryMutation, updateCategoryMutation]);

  // ── Parent tree for Drawer TreeSelect ──────────────────────
  const parentTreeData = useMemo(() => {
    const excluded = editingCategory ? new Set(collectDescendantIds(editingCategory.id, allCategories)) : new Set<string>();
    return buildTree(allCategories.filter((c) => !excluded.has(c.id)));
  }, [allCategories, editingCategory]);

  /* ================================================================
   *  Equipment list state & data（设备列表）
   * ================================================================ */

  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/equipments',
    entityLabel: '设备',
  });

  const filteredActions = useMemo(() => {
    return allActions.filter((a) => {
      // 租户模式下：仅保留新建、编辑、启用/停用
      if (isTenantMode) {
        if (a.type === 'delete') return false;
        if (a.key === 'publish') return false;
        if (a.key === 'revert-to-draft') return false;
      }
      return true;
    });
  }, [allActions, isTenantMode]);

  // Extra search params with typeId filter（按选中分类及其子分类过滤）
  const extraSearchParams = useMemo(() => {
    const params: Record<string, unknown> = { _r: refreshTrigger };
    if (selectedCategoryId) {
      const descendantIds = collectDescendantIds(selectedCategoryId, allCategories);
      params.typeId = descendantIds.length > 1 ? descendantIds.join(',') : selectedCategoryId;
    }
    return params;
  }, [selectedCategoryId, allCategories, refreshTrigger]);

  const handleRowClick = useCallback(
    (record: EquipmentRow) => {
      openTab({
        key: `equipment:detail:${record.id}`,
        label: `设备: ${record.name || record.id}`,
        componentKey: 'EquipmentDetailPage',
        params: { id: record.id as string },
      });
    },
    [openTab],
  );

  // Tree title render（树节点标题渲染）
  const titleRender = useCallback(
    (nodeData: TreeDataNode) => {
      const cat = allCategories.find((c) => c.id === nodeData.key);
      const title = nodeData.title as string;
      const isSelected = selectedCategoryId === nodeData.key;
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 'var(--spacing-03)',
          fontSize: 'var(--grid-font-size)',
          fontFamily: 'var(--font-family)',
          maxWidth: '100%',
        }}>
          <span className={styles.styled}>{title}</span>
          {cat && <Tag color={cat.isActive ? 'green' : 'default'}
            className={styles.rounded}>
            {cat.isActive ? '启用' : '停用'}
          </Tag>}
          {isSelected && canManageCategories && (
            <span className={styles.inlineFlex}>
              <Button type="text" size="small" icon={<EditOutlined />}
                onClick={(e) => { e.stopPropagation(); if (cat) openCategoryEdit(cat); }}
                className={styles.padded} />
              <Button type="text" size="small" danger icon={<DeleteOutlined />}
                onClick={(e) => { e.stopPropagation(); if (cat) handleCategoryDeleteWithCheck(cat as Parameters<typeof handleCategoryDeleteWithCheck>[0]); }}
                className={styles.padded} />
            </span>
          )}
        </span>
      );
    },
    [allCategories, selectedCategoryId, openCategoryEdit, handleCategoryDeleteWithCheck, canManageCategories],
  );

  const treeIcon = navTreeIcon;

  /* ================================================================
   *  Render（渲染）
   * ================================================================ */
  return (
    <>
      <PaneSplitCard
        nav={(
          <>
            <PaneSidebar.Body>
              <Spin spinning={categoriesLoading}>
                {treeData.length === 0 && !categoriesLoading ? (
                  <Empty description="暂无分类" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <Tree
                    treeData={treeData}
                    selectedKeys={selectedCategoryId ? [selectedCategoryId] : []}
                    expandedKeys={expandedKeys}
                    onSelect={handleTreeSelect}
                    onExpand={handleTreeExpand}
                    titleRender={titleRender}
                    showIcon
                    icon={treeIcon}
                    showLine={{ showLeafIcon: false }}
                    className={styles.styled2}
                  />
                )}
              </Spin>
            </PaneSidebar.Body>

            {canManageCategories && (
            <PaneSidebar.Footer>
              <Button type="primary" block icon={<PlusOutlined />} onClick={openCategoryCreate}>
                新增分类
              </Button>
            </PaneSidebar.Footer>
            )}
          </>
        )}
        content={(
          <>
            <div id='ag-crud-toolbar-portal' className='panel-content-toolbar' />

            <AgGridCrudPage
                meta={EQUIPMENT_META}
                columnOverrides={{
                  isActive: {
                    cellRenderer: ({ value }: ICellRendererParams) =>
                      (value as boolean) ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
                  },
                }}
                actions={filteredActions}
                extraSearchParams={extraSearchParams}
                onRowClick={handleRowClick}
              />
          </>
        )}
      />

      {/* ── Category CRUD Modal（分类 CRUD 弹窗） ── */}
      {canManageCategories && (
      <Modal
        title={categoryDrawerMode === 'create' ? '新增设备分类' : '编辑设备分类'}
        open={categoryDrawerOpen}
        onCancel={() => setCategoryDrawerOpen(false)}
        width={312}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div className={styles.flexJustify}>
            <Button onClick={() => setCategoryDrawerOpen(false)}>取消</Button>
            <Button type="primary" onClick={handleCategorySubmit}
              loading={createCategoryMutation.isPending || updateCategoryMutation.isPending}>
              {categoryDrawerMode === 'edit' ? '保存' : '创建'}
            </Button>
          </div>
        }
      >
        <Form form={categoryForm} preserve={false} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item name="code" label="分类编码" tooltip="可选，用于系统标识">
              <Input placeholder="留空则由系统生成" maxLength={50} />
            </Form.Item>
            <Form.Item name="name" label="分类名称" rules={[{ required: true, message: '请输入名称' }]}>
              <Input placeholder="请输入分类名称" maxLength={60} />
            </Form.Item>
            <Form.Item name="parentId" label="父分类" className={styles.gridColumn}>
              <TreeSelect
                allowClear
                placeholder="选择父分类（留空为顶级分类）"
                treeData={parentTreeData}
                treeDefaultExpandAll
                fieldNames={{ label: 'title', value: 'key', children: 'children' }}
                showSearch={{ treeNodeFilterProp: 'title' }}
                className={styles.w100}
              />
            </Form.Item>
            <Form.Item name="sortOrder" label="排序号" rules={[{ type: 'number', min: 0, message: '不能为负数' }]}>
              <InputNumber placeholder="排序号" className={styles.w100} min={0} />
            </Form.Item>
            <Form.Item name="isActive" label="启用状态" valuePropName="checked">
              <Switch checkedChildren="启用" unCheckedChildren="停用" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
      )}

      {modalElements}
      {categoryModalElements}
    </>
  );
};

export default EquipmentsPage;
