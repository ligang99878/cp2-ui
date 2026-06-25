import './ItemsPage.css';
import { DeleteOutlined, EditOutlined, PlusOutlined, UndoOutlined } from '@ant-design/icons';
import { EAV_ENTITY_TYPE_CODE_MAP } from '@pane/shared';
import {
  AgGridCrudPage,
  type AgGridCrudPageRef,
  PaneCard,
  PaneSidebar,
  PaneSplitCard,
  SingleRelationSelect,
  Spin,
  Tag,
  TypedApiClient,
  designTokens,
  useIsPlatformUser,
  useSiteConfig,
  useTabStore,
} from '@pane/web-core';
import { ITEM_META, itemCategorySchema, paginatedSchema } from '@pane-mdg/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EntityMeta, FieldDef } from '@pane-mdg/shared';
import type { ColDef, ICellRendererParams, ValueFormatterParams } from '@pane/web-core';
import { App, Alert, Button, Col, Empty, Form, Input, InputNumber, Modal, Row, Select, Space, Switch, Tooltip, Tree, TreeSelect, Typography } from 'antd';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import AttributeConfigPanel from '@/components/characteristics/AttributeConfigPanel';
import { navTreeIcon } from '../shared/NavTreeIcon';
import { useEntityActions } from '../shared/useEntityActions';

import styles from './ItemsPage.module.css';

import { DATA_TYPE_LABELS } from '@/constants/enum-display';
import { queryKeys } from '@/hooks/query-keys';
import {
  buildAntdTreeData as buildTree,
  collectAncestorPath,
  collectDescendantIds,
  type AntdTreeDataNode as TreeDataNode,
} from '@/utils/category-tree';

const { Text } = Typography;
const ITEM_CATEGORY_TARGET_TYPE = EAV_ENTITY_TYPE_CODE_MAP.ItemCategory;

type CategoryNode = {
  id: string;
  name: string;
  code: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  publishStatus?: string;
  createdAt?: string | null;
  description?: string | null;
};

type ItemRow = { id?: string | number; characteristicValues?: Record<string, string | null> } & Record<string, unknown>;

type CharacteristicOption = {
  id: string;
  code?: string | null;
  label?: string | null;
};

type CharacteristicColumn = {
  id: string;
  code?: string | null;
  name: string;
  dataType: string;
  inputMode?: string | null;
  unit?: { symbol?: string | null; name?: string | null } | null;
  options?: CharacteristicOption[];
};

type ItemCharacteristicRecord = {
  characteristicId: string;
  value?: unknown;
};

type ItemDetailResponse = ItemRow & {
  categoryId?: string;
  itemCharacteristics?: ItemCharacteristicRecord[];
};

type EditableItemRow = ItemRow & {
  __editCategoryPathLabel?: string;
  __editCharacteristicColumns?: CharacteristicColumn[];
};

function characteristicColumnToFieldDef(column: CharacteristicColumn): FieldDef | null {
  const code = column.code;
  if (!code) return null;

  const dataType = column.dataType.toUpperCase();
  let fieldType: FieldDef['type'];
  switch (dataType) {
    case 'NUMBER':
    case 'INTEGER':
      fieldType = 'number';
      break;
    case 'BOOLEAN':
      fieldType = 'boolean';
      break;
    case 'DATE':
    case 'DATETIME':
      fieldType = 'date';
      break;
    case 'ENUM':
      fieldType = 'enum';
      break;
    default:
      fieldType = 'string';
  }

  const unitSymbol = column.unit?.symbol ?? column.unit?.name;
  const label = unitSymbol ? `${column.name}（${unitSymbol}）` : column.name;

  const options = column.options
    ?.filter((opt): opt is CharacteristicOption & { code: string } => !!opt.code)
    .map((opt) => ({ label: opt.label ?? opt.code, value: opt.code }));

  const fieldDef: FieldDef = {
    name: `characteristicValues.${code}`,
    type: fieldType,
    label,
    list: { show: true, sortable: false, filterable: false, width: 100 },
    form: { showInCreate: false, showInEdit: false },
  };

  if (fieldType === 'number' && unitSymbol) {
    fieldDef.numberConfig = { suffix: unitSymbol };
  }

  if (fieldType === 'enum' && options && options.length > 0) {
    fieldDef.options = options;
  }

  return fieldDef;
}

const BASE_UNIT_RELATION = {
  entity: 'unitsOfMeasure',
  queryKey: 'unitsOfMeasure',
  apiEndpoint: '/api/units-of-measure',
  displayField: 'symbol',
  valueField: 'id',
};

function unwrapArrayData<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'data' in value) {
    const nested = (value as { data?: unknown }).data;
    if (Array.isArray(nested)) return nested as T[];
  }
  return [];
}

function buildCharacteristicValuesMap(records: ItemCharacteristicRecord[] | undefined): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const record of records ?? []) {
    values[record.characteristicId] = record.value ?? undefined;
  }
  return values;
}

function getEditableItemColumns(record: ItemRow): CharacteristicColumn[] {
  const columns = (record as EditableItemRow).__editCharacteristicColumns;
  return Array.isArray(columns) ? columns : [];
}

function renderCharacteristicInput(column: CharacteristicColumn, disabled: boolean) {
  const dataType = column.dataType.toUpperCase();
  if (dataType === 'ENUM') {
    return (
      <Select
        allowClear
        disabled={disabled}
        placeholder={`请选择${column.name}`}
        options={(column.options ?? []).map((option) => ({
          label: option.label ?? option.code ?? option.id,
          value: option.code ?? option.id,
        }))}
        showSearch
        optionFilterProp="label"
      />
    );
  }
  if (dataType === 'NUMBER') {
    return <InputNumber disabled={disabled} placeholder={`请输入${column.name}`} className={styles.w100} />;
  }
  if (dataType === 'BOOLEAN') {
    return <Switch disabled={disabled} checkedChildren="是" unCheckedChildren="否" />;
  }
  return <Input disabled={disabled} placeholder={`请输入${column.name}`} />;
}

function buildCharacteristicFormItems(columns: CharacteristicColumn[]) {
  const visibleColumns = columns.filter((column) => column.inputMode !== 'HIDDEN');
  if (visibleColumns.length === 0) {
    return <Alert type="info" showIcon title="当前分类暂无可录入的扩展特征" />;
  }

  return (
    <>
      <Row gutter={16}>
        {visibleColumns.map((column) => {
          const required = column.inputMode === 'REQUIRED';
          const disabled = column.inputMode === 'READONLY';
          const unitLabel = column.unit?.symbol ?? column.unit?.name;
          return (
            <Col span={6} key={column.id}>
              <Form.Item
                name={['characteristicValues', column.id]}
                label={unitLabel ? `${column.name}（${unitLabel}）` : column.name}
                rules={required ? [{ required: true, message: `请输入${column.name}` }] : undefined}
                valuePropName={column.dataType.toUpperCase() === 'BOOLEAN' ? 'checked' : 'value'}
              >
                {renderCharacteristicInput(column, disabled)}
              </Form.Item>
            </Col>
          );
        })}
      </Row>
    </>
  );
}

function buildItemCreateFormItems(categoryPathLabel: string, columns: CharacteristicColumn[]) {
  return (
    <>
      <Form.Item name="categoryId" hidden rules={[{ required: true, message: '请选择物料分类' }]}>
        <Input />
      </Form.Item>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item label="物料分类">
            <Input value={categoryPathLabel} disabled />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="name" label="标准名" rules={[{ required: true, message: '请输入标准名' }]}>
            <Input placeholder="请输入标准名" maxLength={200} />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="commonName" label="通俗名">
            <Input placeholder="请输入通俗名" maxLength={200} />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="baseUnitId" label="基准计量单位" rules={[{ required: true, message: '请选择基准计量单位' }]}>
            <SingleRelationSelect relation={BASE_UNIT_RELATION} placeholder="请选择基准计量单位" />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item name="description" label="描述">
            <Input.TextArea placeholder="请输入描述" />
          </Form.Item>
        </Col>
      </Row>
      {buildCharacteristicFormItems(columns)}
    </>
  );
}

function buildReadonlyItemCreateFormItems() {
  return <Alert type="warning" showIcon message="请先从左侧选择一个物料分类，再新建物料。" />;
}

type ItemsPageMode = 'platform' | 'tenant';

interface ItemsPageProps {
  mode?: ItemsPageMode;
}

const ItemsPage: React.FC<ItemsPageProps> = ({ mode }) => {
  const { apiClient } = useSiteConfig();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const openTab = useTabStore((state) => state.openTab);

  const isPlatformUser = useIsPlatformUser();
  const resolvedMode = mode ?? (isPlatformUser ? 'platform' : 'tenant');
  const canManageCategories = resolvedMode === 'platform';

  // AgGridCrudPage ref for programmatic edit
  const itemsGridRef = useRef<AgGridCrudPageRef<ItemRow>>(null);

  const {
    modalElements: categoryModalElements,
    refreshTrigger: categoryRefreshTrigger,
    handleDeleteWithCheck: handleCategoryDeleteWithCheck,
  } = useEntityActions({
    apiEndpoint: '/api/item-categories',
    entityLabel: '物料分类',
    includeStandardActions: false,
  });

  const {
    allActions: rawItemActions,
    refreshTrigger: itemRefreshTrigger,
    refresh: refreshItems,
    modalElements: itemModalElements,
  } = useEntityActions({
    apiEndpoint: '/api/items',
    entityLabel: '物料',
    createLabel: '新建物料',
  });

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [categoryDrawerMode, setCategoryDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingCategory, setEditingCategory] = useState<CategoryNode | null>(null);
  const [categoryForm] = Form.useForm();
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);
  const hasInitializedRef = useRef(false);

  const {
    data: allCategoriesData,
    isLoading: treeLoading,
    error: treeError,
    isError: isTreeError,
  } = useQuery({
    queryKey: queryKeys.itemCategory.tree(categoryRefreshTrigger),
    queryFn: async () => {
      const typedClient = new TypedApiClient(apiClient);
      const result = await typedClient.get('/api/item-categories', paginatedSchema(itemCategorySchema.passthrough()), {
        params: { all: true, sortBy: 'sortOrder', sortOrder: 'asc' },
      });
      return result.data as CategoryNode[];
    },
  });

  const allCategories = useMemo(
    () => (Array.isArray(allCategoriesData) ? allCategoriesData : []),
    [allCategoriesData],
  );

  const treeData = useMemo(() => buildTree(allCategories), [allCategories]);

  const selectedCategory = useMemo(
    () => allCategories.find((category) => category.id === selectedCategoryId) ?? null,
    [allCategories, selectedCategoryId],
  );

  const selectedCategoryPath = useMemo(
    () => (selectedCategoryId ? collectAncestorPath(selectedCategoryId, allCategories) : []),
    [allCategories, selectedCategoryId],
  );

  const selectedCategoryPathLabel = useMemo(
    () => selectedCategoryPath.map((category) => category.name).join(' / '),
    [selectedCategoryPath],
  );

  const { data: characteristicColumns = [], isLoading: characteristicColumnsLoading } = useQuery({
    queryKey: queryKeys.item.characteristicColumns(selectedCategoryId),
    enabled: resolvedMode === 'tenant' && !!selectedCategoryId,
    queryFn: async () => {
      const response = await apiClient.get('/api/items/characteristic-columns', {
        params: { categoryId: selectedCategoryId },
      });
      return unwrapArrayData<CharacteristicColumn>(response.data);
    },
  });

  const openItemEdit = useCallback(async (record: ItemRow) => {
    if (!record.id || !itemsGridRef.current) return;

    try {
      const detailResponse = await apiClient.get(`/api/items/${String(record.id)}/detail`);
      const detail = detailResponse.data as ItemDetailResponse;
      const categoryId = detail.categoryId ?? (typeof record.categoryId === 'string' ? record.categoryId : undefined);
      const columnsResponse = categoryId
        ? await apiClient.get('/api/items/characteristic-columns', { params: { categoryId } })
        : undefined;
      const editColumns = unwrapArrayData<CharacteristicColumn>(columnsResponse?.data);
      const categoryPath = categoryId ? collectAncestorPath(categoryId, allCategories) : [];
      const editRecord: EditableItemRow = {
        ...record,
        ...detail,
        characteristicValues: buildCharacteristicValuesMap(detail.itemCharacteristics) as Record<string, string | null>,
        __editCategoryPathLabel: categoryPath.map((category) => category.name).join(' / ') || '当前分类',
        __editCharacteristicColumns: editColumns,
      };

      itemsGridRef.current.edit(editRecord);
    } catch (error) {
      const err = error as Error & { data?: { message?: string } };
      message.error(err.data?.message || err.message || '加载物料编辑信息失败');
    }
  }, [allCategories, apiClient, message]);

  const itemActions = useMemo(
    () => rawItemActions.map((action) => (action.type === 'create' ? { ...action, label: '新建物料' } : action)).concat([
      {
        key: 'edit-selected',
        label: '选中编辑',
        scope: 'toolbar' as const,
        singleOnly: true,
        icon: <EditOutlined />,
        onClick: async (records) => {
          if (records.length !== 1) return;
          await openItemEdit(records[0] as ItemRow);
        },
      },
    ]),
    [rawItemActions, openItemEdit],
  );

  const itemExtraSearchParams = useMemo(() => {
    const params: Record<string, unknown> = { _r: itemRefreshTrigger };
    if (selectedCategoryId) {
      const descendantIds = collectDescendantIds(selectedCategoryId, allCategories);
      params.categoryId = descendantIds.length > 1 ? descendantIds.join(',') : selectedCategoryId;
    }
    return params;
  }, [allCategories, itemRefreshTrigger, selectedCategoryId]);

  const itemDefaultCreateValues = useMemo(
    () => (selectedCategoryId ? { categoryId: selectedCategoryId } : undefined),
    [selectedCategoryId],
  );

  const itemCreateFormItems = useMemo(
    () => selectedCategoryId
      ? buildItemCreateFormItems(selectedCategoryPathLabel || selectedCategory?.name || '当前分类', characteristicColumns)
      : buildReadonlyItemCreateFormItems(),
    [characteristicColumns, selectedCategory, selectedCategoryId, selectedCategoryPathLabel],
  );

  const itemEditFormItems = useCallback((record: ItemRow) => {
    const editableRecord = record as EditableItemRow;
    return buildItemCreateFormItems(editableRecord.__editCategoryPathLabel ?? '当前分类', getEditableItemColumns(record));
  }, []);

  const itemFormOverrides = useMemo(() => ({
    categoryId: false,
  }), []);

  const itemMeta = useMemo<EntityMeta>(() => {
    const eavFields = characteristicColumns
      .map(characteristicColumnToFieldDef)
      .filter((field): field is FieldDef => field !== null);
    return {
      ...ITEM_META,
      fields: [...ITEM_META.fields, ...eavFields],
    };
  }, [characteristicColumns]);

  const itemColumnOverrides = useMemo(() => {
    const eavOverrides: Record<string, Partial<ColDef>> = {};
    for (const column of characteristicColumns) {
      const code = column.code;
      if (!code) continue;
      const dataType = column.dataType.toUpperCase();
      const fieldName = `characteristicValues.${code}`;
      const unitSymbol = column.unit?.symbol ?? column.unit?.name;
      if ((dataType === 'NUMBER' || dataType === 'INTEGER') && unitSymbol) {
        eavOverrides[fieldName] = {
          valueFormatter: (params: ValueFormatterParams) => {
            if (params.value == null || params.value === '') return '';
            return `${String(params.value)} ${unitSymbol}`;
          },
        };
      }
      if (dataType === 'BOOLEAN') {
        eavOverrides[fieldName] = {
          valueFormatter: (params: ValueFormatterParams) => {
            if (params.value === true || params.value === 1 || String(params.value).toLowerCase() === 'true') return '是';
            if (params.value === false || params.value === 0 || String(params.value).toLowerCase() === 'false') return '否';
            return '';
          },
        };
      }
    }

    return {
      categoryId: {
        valueGetter: (params: { data?: ItemRow }) => {
          const category = params.data?.category;
          return category && typeof category === 'object' && 'name' in category
            ? String((category as { name?: unknown }).name ?? '')
            : '';
        },
        cellRenderer: (params: ICellRendererParams<ItemRow>) => params.value || '-',
      },
      baseUnitId: {
        valueGetter: (params: { data?: ItemRow }) => {
          const baseUnit = params.data?.baseUnit;
          if (!baseUnit || typeof baseUnit !== 'object') return '';
          const unit = baseUnit as { symbol?: unknown; name?: unknown };
          return String(unit.symbol ?? unit.name ?? '');
        },
        cellRenderer: (params: ICellRendererParams<ItemRow>) => params.value || '-',
      },
      isActive: {
        cellRenderer: (params: ICellRendererParams<ItemRow>) => (
          <Tag color={params.value ? 'green' : 'default'}>{params.value ? '启用' : '停用'}</Tag>
        ),
      },
      ...eavOverrides,
    };
  }, [characteristicColumns]);

  const handleItemRowClick = useCallback(
    (record: ItemRow) => {
      if (!record.id) return;
      openTab({
        key: `item:detail:${record.id}`,
        label: `物料: ${String(record.name ?? record.code ?? record.id)}`,
        componentKey: 'ItemDetailPage',
        params: { id: String(record.id) },
      });
    },
    [openTab],
  );

  useEffect(() => {
    if (allCategories.length > 0 && !hasInitializedRef.current) {
      hasInitializedRef.current = true;
    }
  }, [allCategories]);

  const validatedCategoryId =
    selectedCategoryId && allCategories.length > 0 && !allCategories.find((category) => category.id === selectedCategoryId)
      ? null
      : selectedCategoryId;
  if (validatedCategoryId !== selectedCategoryId) {
    setSelectedCategoryId(validatedCategoryId);
  }

  useEffect(() => {
    if (selectedCategoryId === null && treeData.length > 0) {
      const first = treeData[0];
      if (!first) return;
      const firstKey = first.key as string;
      setSelectedCategoryId(firstKey);
      setExpandedKeys((prev) => (prev.includes(firstKey) ? prev : [...prev, firstKey]));
    }
  }, [selectedCategoryId, treeData]);

  const createCategoryMutation = useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const res = await apiClient.post('/api/item-categories', {
        ...values,
        entityTypeCode: 'ItemCategory',
      });
      return res.data;
    },
    onSuccess: () => {
      message.success('分类创建成功');
      setCategoryDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.itemCategory.all });
    },
    onError: (err: Error & { data?: { message?: string } }) => {
      message.error(err?.data?.message || '创建失败');
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, ...values }: Record<string, unknown> & { id: string }) => {
      const res = await apiClient.patch(`/api/item-categories/${id}`, values);
      return res.data;
    },
    onSuccess: () => {
      message.success('分类更新成功');
      setCategoryDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.itemCategory.all });
    },
    onError: (err: Error & { data?: { message?: string } }) => {
      message.error(err?.data?.message || '更新失败');
    },
  });

  const revertCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post(`/api/item-categories/${id}/revert-to-draft`);
      return res.data;
    },
    onSuccess: () => {
      message.success('已撤回到草稿状态，现在可以编辑');
      void queryClient.invalidateQueries({ queryKey: queryKeys.itemCategory.all });
    },
    onError: (err: Error & { data?: { message?: string } }) => {
      message.error(err?.data?.message || '撤回失败');
    },
  });

  const openCategoryCreate = useCallback(() => {
    categoryForm.resetFields();
    categoryForm.setFieldsValue({
      parentId: selectedCategoryId ?? undefined,
      sortOrder: 0,
      isActive: true,
    });
    setCategoryDrawerMode('create');
    setEditingCategory(null);
    setCategoryDrawerOpen(true);
  }, [categoryForm, selectedCategoryId]);

  const openCategoryEdit = useCallback(
    (category: CategoryNode) => {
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
    },
    [categoryForm],
  );

  const handleCategorySubmit = useCallback(async () => {
    try {
      const values = await categoryForm.validateFields();
      if (categoryDrawerMode === 'create') {
        createCategoryMutation.mutate(values);
      } else if (editingCategory) {
        updateCategoryMutation.mutate({ id: editingCategory.id, ...values });
      }
    } catch {
      // 表单校验失败时保持弹窗打开。
    }
  }, [categoryForm, categoryDrawerMode, editingCategory, createCategoryMutation, updateCategoryMutation]);

  const parentTreeData = useMemo(() => {
    const excluded = editingCategory
      ? new Set(collectDescendantIds(editingCategory.id, allCategories))
      : new Set<string>();
    return buildTree(allCategories.filter((category) => !excluded.has(category.id)));
  }, [allCategories, editingCategory]);

  const handleTreeSelect = useCallback((keys: React.Key[]) => {
    const key = keys[0] as string | undefined;
    setSelectedCategoryId(key ?? null);
  }, []);

  const handleTreeExpand = useCallback((keys: React.Key[]) => {
    setExpandedKeys(keys);
  }, []);

  const titleRender = useCallback(
    (nodeData: TreeDataNode) => {
      const category = allCategories.find((item) => item.id === nodeData.key);
      const title = nodeData.title as string;
      const isSelected = selectedCategoryId === nodeData.key;
      return (
        <span className="items-tree-title">
          <span className="items-tree-title__text">{title}</span>
          {category && (
            <Tag color={category.isActive ? 'green' : 'default'} className={styles.rounded}>
              {category.isActive ? '启用' : '停用'}
            </Tag>
          )}
          {isSelected && canManageCategories && (
            <span className="items-tree-title__actions">
              {category?.publishStatus && category.publishStatus !== 'DRAFT' ? (
                <Tooltip title="撤回到草稿状态后可编辑">
                  <Button
                    type="text"
                    size="small"
                    icon={<UndoOutlined />}
                    loading={revertCategoryMutation.isPending}
                    onClick={(event) => {
                      event.stopPropagation();
                      revertCategoryMutation.mutate(category.id);
                    }}
                    className={styles.padded}
                  />
                </Tooltip>
              ) : (
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (category) openCategoryEdit(category);
                  }}
                  className={styles.padded2}
                />
              )}
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={(event) => {
                  event.stopPropagation();
                  if (category) handleCategoryDeleteWithCheck(category as Parameters<typeof handleCategoryDeleteWithCheck>[0]);
                }}
                className={styles.padded2}
              />
            </span>
          )}
        </span>
      );
    },
    [
      allCategories,
      canManageCategories,
      handleCategoryDeleteWithCheck,
      openCategoryEdit,
      revertCategoryMutation,
      selectedCategoryId,
    ],
  );

  return (
    <>
      <PaneSplitCard
        style={{ flex: 1, minHeight: 0 }}
        navClassName={`items-page-sidebar ${styles.sidebarContainer}`}
        nav={(
          <>
            <PaneSidebar.Body>
              <Spin spinning={treeLoading}>
                {isTreeError ? (
                  <Empty description={`加载失败: ${treeError?.message || '未知错误'}`} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : treeData.length === 0 && !treeLoading ? (
                  <Empty description={`暂无分类 (数据: ${allCategories.length})`} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <Tree
                    treeData={treeData}
                    selectedKeys={selectedCategoryId ? [selectedCategoryId] : []}
                    expandedKeys={expandedKeys}
                    onSelect={handleTreeSelect}
                    onExpand={handleTreeExpand}
                    titleRender={titleRender}
                    showIcon
                    icon={navTreeIcon}
                    showLine={{ showLeafIcon: false }}
                    className={styles.styled2}
                  />
                )}
              </Spin>
            </PaneSidebar.Body>

            {canManageCategories && (
              <PaneSidebar.Footer>
                <div style={{ display: 'flex', gap: designTokens.spacing03 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCategoryCreate} style={{ flex: 1 }}>
                    新增分类
                  </Button>
                </div>
              </PaneSidebar.Footer>
            )}
          </>
        )}
        content={resolvedMode === 'platform' ? (
          selectedCategory ? (
            <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
              <AttributeConfigPanel
                targetType={ITEM_CATEGORY_TARGET_TYPE}
                categoryId={selectedCategory.id}
                categoryPath={selectedCategoryPath}
                showBuiltinFields
              />
            </div>
          ) : (
            <PaneCard preset="CENTER" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="请从左侧选择物料分类" />
            </PaneCard>
          )
        ) : (
          <>
            <div id="ag-crud-toolbar-portal" className="panel-content-toolbar" />
            {selectedCategory ? (
              <Spin spinning={characteristicColumnsLoading} style={{ flex: 1, minHeight: 0 }}>
                <AgGridCrudPage<ItemRow>
                  ref={itemsGridRef}
                  meta={itemMeta}
                  formOverrides={itemFormOverrides}
                  columnOverrides={itemColumnOverrides}
                  actions={itemActions}
                  extraSearchParams={itemExtraSearchParams}
                  defaultCreateValues={itemDefaultCreateValues}
                  createFormItems={itemCreateFormItems}
                  editFormItems={itemEditFormItems}
                  createTitle="新建物料"
                  onCreateSuccess={refreshItems}
                  onRowClick={handleItemRowClick}
                />
              </Spin>
            ) : (
              <PaneCard preset="CENTER" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="请从左侧选择平台物料分类后录入物料" />
              </PaneCard>
            )}
          </>
        )}
      />

      {canManageCategories && (
        <Modal
          title={categoryDrawerMode === 'create' ? '新增物料分类' : '编辑物料分类'}
          open={categoryDrawerOpen}
          onCancel={() => setCategoryDrawerOpen(false)}
          width={312}
          centered
          destroyOnHidden={false}
          forceRender
          styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
          footer={
            <div className="items-modal-footer">
              <Button onClick={() => setCategoryDrawerOpen(false)}>取消</Button>
              <Button
                type="primary"
                loading={createCategoryMutation.isPending || updateCategoryMutation.isPending}
                onClick={() => {
                  void handleCategorySubmit();
                }}
              >
                {categoryDrawerMode === 'create' ? '创建' : '保存'}
              </Button>
            </div>
          }
        >
          <Form form={categoryForm} preserve={false} layout="vertical">
            <div className="items-form-grid">
              <Form.Item name="code" label="分类编码" tooltip="可选，用于系统标识">
                <Input placeholder="留空则由系统生成" maxLength={50} />
              </Form.Item>
              <Form.Item name="name" label="分类名称" rules={[{ required: true, message: '请输入分类名称' }]}>
                <Input placeholder="请输入分类名称" maxLength={60} />
              </Form.Item>
              <Form.Item name="parentId" label="父分类" className="items-form-grid__full">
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

      {categoryModalElements}
      {resolvedMode === 'tenant' && itemModalElements}
    </>
  );
};

export default ItemsPage;
