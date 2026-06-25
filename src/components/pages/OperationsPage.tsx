import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UndoOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { EAV_ENTITY_TYPE_CODE_MAP } from '@pane/shared';
import { Spin, Tag, designTokens, useIsPlatformUser, useSiteConfig, Modal, PaneCard, PaneSidebar, PaneSplitCard, AgGridCrudPage, type CrudAction } from '@pane/web-core';
import { OPERATION_META } from '@pane-mdg/shared';
import { useQuery, useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Tree, TreeSelect, Button, App, Empty, Form, InputNumber, Input, Switch, Tooltip, Space } from 'antd';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import { queryKeys } from '../../hooks/query-keys';
import { navTreeIcon } from '../shared/NavTreeIcon';
import { useEntityActions } from '../shared/useEntityActions';

import type { OperationRow, NamedRef } from '@/types/mdm-relations';
import InlineAttributePanel from '@/components/characteristics/InlineAttributePanel';
import NavigableLink from '../shared/NavigableLink';

import styles from './OperationsPage.module.css';

import CategoryAttributesPanel from '@/components/characteristics/CategoryAttributesPanel';
import CategoryInheritedAttributesSummary from '@/components/characteristics/CategoryInheritedAttributesSummary';
import {
  buildAntdTreeData as buildTree,
  collectDescendantIds,
  collectAncestorPath,
  collectDirectChildren,
  type AntdTreeDataNode as TreeDataNode,
} from '@/utils/category-tree';

/** Category node returned by GET /external/v1/categories/operations */
type CategoryNode = {
  id: string;
  code: string | null;
  name: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  publishStatus?: string;
  operationCount?: number;
};

const OPERATION_TYPE_TARGET_TYPE = EAV_ENTITY_TYPE_CODE_MAP.OperationType;

// 注：buildTree / collectDescendantIds / TreeDataNode 已抽离至 @/utils/category-tree（消除 DRY）

/* ================================================================
 *  OperationsPage — 工艺工序分类（左侧分类导航 + 右侧分类属性维护）
 * ================================================================ */
 
const OperationsPage: React.FC<{ initialCategoryId?: string }> = ({ initialCategoryId }) => {

  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();

  // 平台用户保留完整 CRUD 权限；租户用户仅有启停（启用/停用）权限，
  // 不应看到：新增分类、编辑分类、删除分类的按钮。
  const isPlatformUser = useIsPlatformUser();
  const canManageCategories = isPlatformUser;

  /* ================================================================
   *  Category sidebar state & data（分类侧栏）
   * ================================================================ */
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(initialCategoryId ?? null);

  // Category drawer（分类抽屉）
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [categoryDrawerMode, setCategoryDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingCategory, setEditingCategory] = useState<CategoryNode | null>(null);
  const [categoryForm] = Form.useForm();

  // Sync when initialCategoryId changes (cross-page navigation)
  const prevInitialCategoryId = useRef(initialCategoryId);
  useEffect(() => {
    if (initialCategoryId && initialCategoryId !== prevInitialCategoryId.current) {
      setSelectedCategoryId(initialCategoryId);
      prevInitialCategoryId.current = initialCategoryId;
    }
  }, [initialCategoryId]);

  // Category publish actions（分类发布操作）
  const {
    modalElements: categoryModalElements,
    refreshTrigger: categoryRefreshTrigger,
    refresh: refreshCategories,
    handleDeleteWithCheck: handleCategoryDeleteWithCheck,
  } = useEntityActions({
    apiEndpoint: '/api/operation-types',
    entityLabel: '工序分类',
    includeStandardActions: false,
  });

  // Fetch all operation types（查询全部工序类型）
  const { data: allCategoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: queryKeys.operationType.allFlat(categoryRefreshTrigger),
    queryFn: async () => {
      const res = await apiClient.get('/external/v1/categories/operations');
      return res.data as CategoryNode[];
    },
  });

  const allCategories = useMemo(
    () => {
      const raw = Array.isArray(allCategoriesData) ? allCategoriesData : [];
      return [...raw].sort((a, b) => a.sortOrder - b.sortOrder);
    },
    [allCategoriesData],
  );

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

  // Category drawer handlers（分类抽屉操作）— placed before titleRender so they are in scope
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

  // Revert category to draft（撤回分类到草稿状态）
  const revertCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post(`/api/operation-types/${id}/revert-to-draft`);
      return res.data;
    },
    onSuccess: () => {
      message.success('已撤回到草稿状态，现在可以编辑');
      refreshCategories();
    },
    onError: (err: Error & { data?: { message?: string } }) => { message.error(err?.data?.message || '撤回失败'); },
  });

  // Tree title render（树节点标题渲染）
  const titleRender = useCallback(
    (nodeData: TreeDataNode) => {
      const cat = allCategories.find((c) => c.id === nodeData.key);
      const title = nodeData.title as string;
      const count = cat?.operationCount ?? 0;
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
          {count > 0 && (
            <Tag className={styles.rounded}>
              {count}
            </Tag>
          )}
          {cat && <Tag color={cat.isActive ? 'green' : 'default'}
            className={styles.rounded}>
            {cat.isActive ? '启用' : '停用'}
          </Tag>}
          {isSelected && canManageCategories && (
            <span className={styles.inlineFlex}>
              {cat?.publishStatus && cat.publishStatus !== 'DRAFT' ? (
                <Tooltip title="撤回到草稿状态后可编辑">
                  <Button type="text" size="small" icon={<UndoOutlined />}
                    loading={revertCategoryMutation.isPending}
                    onClick={(e) => { e.stopPropagation(); if (cat) revertCategoryMutation.mutate(cat.id); }}
                    className={styles.padded} />
                </Tooltip>
              ) : (
                <Button type="text" size="small" icon={<EditOutlined />}
                  onClick={(e) => { e.stopPropagation(); if (cat) openCategoryEdit(cat); }}
                  className={styles.padded2} />
              )}
              <Button type="text" size="small" danger icon={<DeleteOutlined />}
                onClick={(e) => { e.stopPropagation(); if (cat) handleCategoryDeleteWithCheck(cat as Parameters<typeof handleCategoryDeleteWithCheck>[0]); }}
                className={styles.padded2} />
            </span>
          )}
        </span>
      );
    },
    [allCategories, selectedCategoryId, openCategoryEdit, handleCategoryDeleteWithCheck, revertCategoryMutation, canManageCategories],
  );

  const treeIcon = navTreeIcon;

  // Auto-reset when selected category is deleted (computed during render per React guidelines)
  const validSelectedCategoryId = selectedCategoryId && allCategories.length > 0 && !allCategories.find((s) => s.id === selectedCategoryId)
    ? allCategories[0]!.id
    : selectedCategoryId;
  if (validSelectedCategoryId !== selectedCategoryId) {
    setSelectedCategoryId(validSelectedCategoryId);
  }

  // Category mutations（分类 CRUD）
  const createCategoryMutation = useMutation({
    mutationFn: async (values: Record<string, unknown>): Promise<{ id?: string }> => {
      const res = await apiClient.post('/api/operation-types', values);
      return res.data?.data ?? res.data;
    },
    onSuccess: (data, variables) => {
      message.success('分类创建成功');
      setCategoryDrawerOpen(false);
      refreshCategories();
      if (data?.id) {
        setSelectedCategoryId(data.id as string);
        // Auto-expand parent node so new child is visible
        const parentId = variables?.parentId as string | undefined;
        if (parentId) {
          setExpandedKeys((prev) => prev.includes(parentId) ? prev : [...prev, parentId]);
        }
      }
    },
    onError: (err: Error & { data?: { message?: string } }) => { message.error(err?.data?.message || '创建失败'); },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, ...values }: Record<string, unknown> & { id: string }) => {
      const res = await apiClient.patch(`/api/operation-types/${id}`, values);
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
   *  Tenant mode: operation list state & logic（租户模式工序列表）
   * ================================================================ */
  const [selectedOpId, setSelectedOpId] = useState<string | null>(null);
  const [operations, setOperations] = useState<OperationRow[]>([]);

  const {
    allActions: rawOperationActions,
    handleDeleteWithCheck,
    modalElements: operationModalElements,
    refreshTrigger,
  } = useEntityActions({
    apiEndpoint: '/api/operations',
    entityLabel: '工序',
    includeStandardActions: true,
  });

  const handleOperationDelete = useCallback(
    (records: OperationRow[]) => {
      if (records.length === 0) return;
      if (records.length === 1) {
        handleDeleteWithCheck(records[0] as Parameters<typeof handleDeleteWithCheck>[0]);
        return;
      }
      modal.confirm({
        title: '批量删除工序',
        icon: <ExclamationCircleOutlined />,
        content: `确定删除选中的 ${records.length} 条工序？此操作不可撤销。`,
        okText: '确认删除',
        okType: 'danger',
        cancelText: '取消',
        onOk: () => {
          records.forEach((r) => handleDeleteWithCheck(r as Parameters<typeof handleDeleteWithCheck>[0]));
        },
      });
    },
    [handleDeleteWithCheck, modal],
  );

  const operationActions = useMemo<CrudAction[]>(() => {
    if (!isPlatformUser) {
      return rawOperationActions.filter((a) => a.key === 'toggle-active') as CrudAction[];
    }
    return rawOperationActions.map((a) => {
      if (a.type === 'create') return { ...a, label: '新建工序' } as CrudAction;
      if (a.type === 'delete')
        return {
          ...a,
          type: undefined,
          onClick: (records: Record<string, unknown>[]) => handleOperationDelete(records as OperationRow[]),
        } as CrudAction;
      return a as CrudAction;
    });
  }, [rawOperationActions, isPlatformUser, handleOperationDelete]);

  const handleOpRowClick = useCallback((record: OperationRow) => {
    setSelectedOpId(record.id as string);
  }, []);

  const handleCloseOpDetail = useCallback(() => {
    setSelectedOpId(null);
  }, []);

  const extraSearchParams = useMemo(() => {
    const params: Record<string, unknown> = { _r: refreshTrigger };
    if (selectedCategoryId) {
      const descendantIds = collectDescendantIds(selectedCategoryId, allCategories);
      params.operationTypeId = descendantIds.length > 1 ? descendantIds.join(',') : selectedCategoryId;
    }
    return params;
  }, [selectedCategoryId, allCategories, refreshTrigger]);

  const operationColumnOverrides = useMemo(
    () => ({
      code: {
        cellRenderer: (params: ICellRendererParams<OperationRow>) => {
          const r = params.data;
          if (!r?.id) return params.value;
          return (
            <NavigableLink
              tabKey={`operation:detail:${r.id}`}
              tabLabel={`工序: ${r.name || r.code}`}
              componentKey="OperationDetailPage"
              params={{ id: r.id as string }}
              stopPropagation
            >
              {params.value}
            </NavigableLink>
          );
        },
      },
      operationTypeId: {
        hide: false,
        flex: 1,
        minWidth: 100,
        headerName: '所属分类',
        valueGetter: (p: { data?: OperationRow }) => (p.data as OperationRow & { operationType?: { name?: string } })?.operationType?.name ?? '',
        cellRenderer: (p: ICellRendererParams<OperationRow>) => {
          if (!p.data) return null;
          const record = p.data as OperationRow & { operationType?: { name?: string }; operationTypeId?: string };
          const name = record.operationType?.name;
          if (!name) return <span className={styles.text_placeholder}>-</span>;
          return (
            <span
              className={styles.colored}
              onClick={(e) => {
                e.stopPropagation();
                if (record.operationTypeId) setSelectedCategoryId(record.operationTypeId);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.textDecoration = 'underline';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.textDecoration = 'none';
              }}
            >
              {name}
            </span>
          );
        },
      },
      workCenterId: {
        flex: 1,
        minWidth: 100,
        valueGetter: (p: { data?: OperationRow }) => (p.data as OperationRow & { workCenter?: { name?: string } })?.workCenter?.name ?? '',
        cellRenderer: (p: ICellRendererParams<OperationRow>) => {
          if (!p.data) return null;
          const name = (p.data as OperationRow & { workCenter?: { name?: string } }).workCenter?.name;
          if (!name) return <span className={styles.text_placeholder}>-</span>;
          return (
            <NavigableLink
              tabKey="work-centers"
              tabLabel="工作中心"
              componentKey="WorkCentersPage"
              stopPropagation
            >
              {name}
            </NavigableLink>
          );
        },
      },
      publishStatus: {
        cellRenderer: (p: ICellRendererParams<OperationRow>) => {
          if (!p.data) return null;
          const status = p.data.publishStatus as string;
          const colorMap: Record<string, string> = { DRAFT: 'default', PUBLISHED: 'green', ARCHIVED: 'orange' };
          const labelMap: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档' };
          return <Tag color={colorMap[status] ?? 'default'} className={styles.rounded2}>{labelMap[status] ?? status}</Tag>;
        },
      },
    }),
    [setSelectedCategoryId],
  );

  const selectedOp = useMemo(
    () => (selectedOpId ? operations.find((op) => op.id === selectedOpId) ?? null : null),
    [selectedOpId, operations],
  );

  /* ================================================================
   *  Computed values for right panel（右侧面板计算值）
   * ================================================================ */

  const selectedCategory = useMemo(
    () => allCategories.find((c) => c.id === selectedCategoryId) ?? null,
    [allCategories, selectedCategoryId],
  );

  const selectedCategoryPath = useMemo(
    () => (selectedCategoryId ? collectAncestorPath(selectedCategoryId, allCategories) : []),
    [allCategories, selectedCategoryId],
  );

  const directChildCategories = useMemo(
    () => (selectedCategoryId ? collectDirectChildren(selectedCategoryId, allCategories) : []),
    [allCategories, selectedCategoryId],
  );

  const selectCategory = useCallback((categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setExpandedKeys((prev) => (prev.includes(categoryId) ? prev : [...prev, categoryId]));
  }, []);

  const childCategoryColumns = useMemo<ColDef<CategoryNode>[]>(
    () => [
      {
        field: 'code',
        headerName: '分类编码',
        width: 180,
        cellRenderer: (params: ICellRendererParams<CategoryNode>) => params.value || '-',
      },
      {
        field: 'name',
        headerName: '分类名称',
        flex: 1,
        minWidth: 220,
        cellRenderer: (params: ICellRendererParams<CategoryNode>) => {
          const record = params.data;
          if (!record) return '-';
          return (
            <span
              className={styles.colored}
              onClick={() => selectCategory(record.id)}
              onMouseEnter={(event) => {
                event.currentTarget.style.textDecoration = 'underline';
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.textDecoration = 'none';
              }}
            >
              {record.name}
            </span>
          );
        },
      },
      {
        headerName: '下级分类',
        width: 100,
        valueGetter: (params) => {
          const record = params.data;
          if (!record) return 0;
          return allCategories.filter((category) => category.parentId === record.id).length;
        },
      },
      {
        field: 'isActive',
        headerName: '启用',
        width: 90,
        cellRenderer: (params: ICellRendererParams<CategoryNode>) => (
          <Tag color={params.value ? 'green' : 'default'}>{params.value ? '启用' : '停用'}</Tag>
        ),
      },
      { field: 'sortOrder', headerName: '排序', width: 90 },
    ],
    [allCategories, selectCategory],
  );

  const defaultChildCategoryColDef = useMemo<ColDef<CategoryNode>>(
    () => ({
      resizable: true,
      suppressMovable: true,
    }),
    [],
  );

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
        content={isPlatformUser ? (
          <>
            {canManageCategories && selectedCategory ? (
              <div className="panel-content-toolbar" style={{ justifyContent: 'flex-end' }}>
                <Space>
                  <Button icon={<PlusOutlined />} type="primary" onClick={openCategoryCreate}>
                    新增子分类
                  </Button>
                  <Button icon={<EditOutlined />} onClick={() => openCategoryEdit(selectedCategory)}>
                    编辑当前分类
                  </Button>
                </Space>
              </div>
            ) : null}

            {selectedCategory ? (
              <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <PaneCard size="small" title="直接子分类" style={{ marginBottom: designTokens.spacing04 }}>
                  {directChildCategories.length > 0 ? (
                    <AgGridCrudPage<CategoryNode>
                      containerHeight={260}
                      rowData={directChildCategories}
                      columnDefs={childCategoryColumns}
                      defaultColDef={defaultChildCategoryColDef}
                      getRowId={(params) => params.data.id}
                      overlayNoRowsTemplate="当前分类暂无直接子分类"
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                  ) : (
                    <Empty description="当前分类暂无直接子分类，可在这里作为叶子分类维护属性" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  )}
                </PaneCard>

                <PaneCard size="small" title="继承属性" style={{ marginBottom: designTokens.spacing04 }}>
                  <CategoryInheritedAttributesSummary
                    categoryPath={selectedCategoryPath}
                    targetType={OPERATION_TYPE_TARGET_TYPE}
                  />
                </PaneCard>

                <PaneCard size="small" title="当前分类属性">
                  <CategoryAttributesPanel
                    categoryId={selectedCategory.id}
                    targetType={OPERATION_TYPE_TARGET_TYPE}
                  />
                </PaneCard>
              </div>
            ) : (
              <PaneCard preset="CENTER" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="请从左侧选择工序分类" />
              </PaneCard>
            )}
          </>
        ) : (
          <>
            <div id="ag-crud-toolbar-portal" className="panel-content-toolbar" />

            <AgGridCrudPage<OperationRow>
              meta={OPERATION_META}
              columnOverrides={operationColumnOverrides}
              actions={operationActions}
              extraSearchParams={extraSearchParams}
              defaultCreateValues={selectedCategoryId ? { operationTypeId: selectedCategoryId } : undefined}
              onRowClick={handleOpRowClick}
              onDataLoaded={setOperations}
              createTitle="新建工序"
            />

            {/* 浮动详情面板 */}
            {selectedOpId && selectedOp && (
              <div
                style={{
                  width: 420,
                  minWidth: 420,
                  background: 'var(--background)',
                  borderRadius: 'var(--border-radius)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  alignSelf: 'stretch',
                  borderLeft: `1px solid ${designTokens.borderSubtle}`,
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: `${designTokens.spacing05}px ${designTokens.spacing06}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: `1px solid ${designTokens.borderSubtle}`,
                    flexShrink: 0,
                  }}
                >
                  <span className={styles.weight6002}>工序概览</span>
                  <Button type="text" icon={<CloseOutlined />} size="small" onClick={handleCloseOpDetail} />
                </div>

                {/* Body */}
                <div className="panel-tree-body">
                  {/* 基础信息 */}
                  <div className={styles.mbvar___spacing_06}>
                    <div className={styles.weight6003}>基础信息</div>
                    <div className={styles.gridContainer}>
                      {/* 工序编码 */}
                      <div>
                        <div className={styles.mbvar___spacing_01_M}>工序编码</div>
                        <div className={styles.colored4}>{(selectedOp.code as string) || <span className={styles.text_disabled}>—</span>}</div>
                      </div>
                      {/* 工序名称 */}
                      <div>
                        <div className={styles.mbvar___spacing_01_M}>工序名称</div>
                        <div className={styles.colored4}>{(selectedOp.name as string) || <span className={styles.text_disabled}>—</span>}</div>
                      </div>
                      {/* 所属分类 */}
                      <div>
                        <div className={styles.mbvar___spacing_01_M}>所属分类</div>
                        <div className={styles.colored4}>{((selectedOp.operationType as NamedRef | undefined)?.name as string) || <span className={styles.text_disabled}>—</span>}</div>
                      </div>
                      {/* 发布状态 */}
                      <div>
                        <div className={styles.mbvar___spacing_01_M}>发布状态</div>
                        <div className={styles.textvar___grid_font_size}>
                          {(() => {
                            const status = selectedOp.publishStatus as string;
                            const labelMap: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档' };
                            const colorMap: Record<string, string> = { DRAFT: 'default', PUBLISHED: 'green', ARCHIVED: 'orange' };
                            return (
                              <Tag color={colorMap[status] ?? 'default'} className={styles.rounded2}>
                                {labelMap[status] ?? status ?? '—'}
                              </Tag>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 扩展属性 */}
                  <InlineAttributePanel
                    entityType="OPERATION"
                    entityId={selectedOpId}
                    categoryId={(selectedOp.operationTypeId ?? (selectedOp.operationType as NamedRef | undefined)?.id) as string | undefined}
                    categoryName={(selectedOp.operationType as NamedRef | undefined)?.name as string | undefined}
                  />
                </div>
              </div>
            )}
          </>
        )}
      />

      {/* ── Category CRUD Modal (only when canManageCategories) ── */}
      {canManageCategories && <Modal
        title={categoryDrawerMode === 'create' ? '新增工序分类' : '编辑工序分类'}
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
        <Form form={categoryForm} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item name="code" label="分类编码" tooltip="可选，用于系统标识（如 CUTTING, TEMPERING）">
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
      </Modal>}

      {/* useEntityActions modal elements（发布操作弹窗） */}
      {categoryModalElements}
      {!isPlatformUser && operationModalElements}
    </>
  );
};

export default OperationsPage;
