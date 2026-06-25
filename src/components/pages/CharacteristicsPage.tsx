import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UndoOutlined,
  SettingOutlined,
  LinkOutlined,
  SearchOutlined,
  MinusCircleOutlined
} from '@ant-design/icons';
import {
  ACTION_COL_DEFAULTS,
  Divider,
  Space,
  Spin,
  Tag,
  TypedApiClient,
  AgGridCrudPage,
  type AgGridCrudPageRef,
  confirmDeleteWithAck,
  designTokens as dt,
  useSiteConfig,
  Modal
} from '@pane/web-core';
import { extractDependencies } from '@pane-mdg/shared';
import { useQuery, useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Empty, Button, Tooltip, App, Form, Input, InputNumber, Select, TreeSelect, Drawer, Collapse } from 'antd';
import React, { useState, useCallback, useMemo, useRef } from 'react';
import { z } from 'zod';

import { DATA_TYPE_LABELS, DATA_TYPE_OPTIONS, ROLE_OPTIONS } from '../../constants/enum-display';
import { REFERENCE_TARGET_OPTIONS, useReferenceTreeQuery } from '@/hooks/useSharedQueries';
import { usePlatformEntityFieldsQuery } from '@/hooks/usePlatformQueries';
import BatchBindModal from '../characteristics/BatchBindModal';
import ConditionBuilder from '../shared/ConditionBuilder';
import FormulaBuilder from '../shared/FormulaBuilder';
import type { FormulaCharacteristic } from '../shared/FormulaBuilder';
import NavigableLink from '../shared/NavigableLink';

import styles from './CharacteristicsPage.module.css';

import type { UnitOfMeasureItem } from '@/types/mdm-relations';

interface CharacteristicItem {
  id: string;
  code: string;
  name: string;
  dataType: string;
  unitId?: string | null;
  unit?: {
    id: string;
    code: string;
    name: string;
    symbol?: string | null;
  } | null;
  itemCategoryId?: string | null;
  itemCategory?: { id: string; name: string; type?: string } | null;
  operationCategoryId?: string | null;
  operationType?: { code: string; name: string } | null;
  isActive: boolean;
  publishStatus?: string;
  sortOrder: number;
  description?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  allowedRoles?: string[];
  defaultRole?: string | null;
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  formulaDescription?: string | null;
  visibilityRule?: {
    expression?: string;
    operator?: string;
    value?: string;
  } | null;
  options?: CharacteristicOptionItem[];
  associatedTargets?: Array<{
    targetType: string;
    targetId: string;
    targetName: string;
  }>;
  extensions?: Record<string, unknown> | null;
}

interface CharacteristicOptionItem {
  id: string;
  characteristicId: string;
  valueCode: string;
  valueDisplay: string;
  sortOrder: number;
  isActive: boolean;
  enableDrawing?: boolean;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ── Type icon mapping for characteristic data types ─────────────

const TYPE_ICONS: Record<string, string> = {
  number: '#',
  integer: '#',
  enum: '≡',
  string: 'Aa',
  boolean: '✓',
  file: '📎',
  drawing: '✎',
  formula: 'fx'
};

// ── Reverse reference: items using a given characteristic (关系可见化 R4-3) ──

const ItemsUsingCharacteristic: React.FC<{ characteristicId?: string }> = ({ characteristicId }) => {
  const { apiClient } = useSiteConfig();

  const { data, isLoading } = useQuery({
    queryKey: ['itemCharacteristics', '__by_char__', characteristicId],
    queryFn: async () => {
      const resp = await apiClient.get('/api/char-bindings/by-characteristic', {
        params: { characteristicId }
      });
      const list = Array.isArray(resp.data) ? resp.data : (resp.data?.data ?? []);
      return list as Array<{
        id: string;
        instanceId: string;
        instance?: { id: string; code: string; displayName: string };
      }>;
    },
    enabled: !!characteristicId
  });

  if (isLoading) return <Spin size='small' />;
  if (!data || data.length === 0)
    return (
      <Empty description='暂无物料使用该属性' image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: dt.spacing03 }} />
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: dt.spacing02 }}>
      {data.map((ic) => (
        <div
          key={ic.id}
          style={{
            padding: '4px 8px',
            borderRadius: dt.borderRadius,
            border: `1px solid ${dt.borderSubtle}`
          }}
        >
          {ic.instance ? (
            <NavigableLink
              tabKey={`item:detail:${ic.instance.id}`}
              tabLabel={`物料: ${ic.instance.displayName || ic.instance.code}`}
              componentKey='ItemDetailPage'
              params={{ id: ic.instance.id }}
            >
              {ic.instance.displayName || ic.instance.code} ({ic.instance.code})
            </NavigableLink>
          ) : (
            <span style={{ color: dt.textPlaceholder }}>{ic.instanceId}</span>
          )}
        </div>
      ))}
    </div>
  );
};

// ── Styles ──────────────────────────────────────────────────────

const containerStyle: React.CSSProperties = {
  flex: 1,
  height: '100%',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  background: dt.background,
  borderRadius: dt.borderRadius,
  border: '1px solid var(--border-default, #e6eaf0)',
  boxShadow: 'var(--shadow-02, 0 2px 6px rgba(0, 49, 83, 0.04), 0 8px 24px rgba(15, 22, 30, 0.06))'
};

// ── ReferenceConfigFields — 引用类型两级配置区（内联子组件，封装 hook 调用）────

interface ReferenceConfigFieldsProps {
  referenceTarget: string | undefined;
}

function ReferenceConfigFields({ referenceTarget }: ReferenceConfigFieldsProps) {
  const { treeData, isHierarchical, isLoading: treeLoading } = useReferenceTreeQuery(referenceTarget ?? '');
  const { data: entityFields } = usePlatformEntityFieldsQuery(referenceTarget ?? '');
  const fieldOptions = (entityFields ?? []).map((f) => ({
    value: f.name,
    label: f.documentation?.trim() ? `${f.documentation}（${f.name}）` : f.name,
  }));

  return (
    <>
      {isHierarchical && (
        <Collapse
          ghost
          size='small'
          items={[{
            key: 'scope',
            label: <span style={{ fontSize: 13, color: 'var(--color-text-secondary, #5c6c7e)' }}>候选范围（可选）— 限定在某个节点下</span>,
            children: (
              <Form.Item
                name='referenceScopeCode'
                style={{ marginBottom: 0 }}
                extra='选择后，候选列表只展示该节点下的子项；不选则显示全部。'
              >
                <TreeSelect
                  allowClear
                  showSearch
                  treeNodeFilterProp='title'
                  loading={treeLoading}
                  treeData={treeData}
                  placeholder='不限，显示全部'
                  treeDefaultExpandAll={false}
                />
              </Form.Item>
            ),
          }]}
        />
      )}

      {fieldOptions.length > 0 && (
        <div style={{ display: 'flex', gap: 8 }}>
          <Form.Item name='referenceDisplayField' label='展示字段' style={{ flex: 1 }} extra='UI 显示给用户的字段，默认 name'>
            <Select
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              options={fieldOptions}
              placeholder='默认 name'
            />
          </Form.Item>
          <Form.Item name='referenceValueField' label='值字段' style={{ flex: 1 }} extra='实际保存/比较的字段，默认 code'>
            <Select
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              options={fieldOptions}
              placeholder='默认 code'
            />
          </Form.Item>
        </div>
      )}
    </>
  );
}

// ── Main Component ──────────────────────────────────────────────

export default function CharacteristicsPage() {
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();
  const gridRef = useRef<AgGridCrudPageRef<CharacteristicItem>>(null);

  // ── State ─────────────────────────────────────────────────────

  // Drawer state for characteristic CRUD
  const [charDrawer, setCharDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record?: CharacteristicItem;
  }>({ open: false, mode: 'create' });
  const [charForm] = Form.useForm();

  // Drawer state for option list + CRUD
  const [optListDrawer, setOptListDrawer] = useState<{
    open: boolean;
    characteristicId?: string;
    characteristicName?: string;
  }>({ open: false });
  const [optDrawer, setOptDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    characteristicId?: string;
    record?: CharacteristicOptionItem;
  }>({ open: false, mode: 'create' });
  const [optForm] = Form.useForm();

  // Selected rows for toolbar batch actions
  const [selectedRows, setSelectedRows] = useState<CharacteristicItem[]>([]);
  const [batchBindOpen, setBatchBindOpen] = useState(false);

  // Detail drawer state — opened on row click
  const [detailItem, setDetailItem] = useState<CharacteristicItem | null>(null);

  // Filter state (frontend filtering via useMemo)
  const [searchText, setSearchText] = useState('');
  const [filterDataType, setFilterDataType] = useState<string | undefined>();
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterActive, setFilterActive] = useState<string | undefined>();

  // ConditionBuilder (visibilityRule) state — 独立于 Form，提交时序列化
  const [visExpr, setVisExpr] = useState('');
  const [visOp, setVisOp] = useState<string | undefined>(undefined);
  const [visVal, setVisVal] = useState('');

  // ── Fetch all characteristics ────────────────────────────────
  const {
    data: characteristicsData,
    isLoading,
    refetch
  } = useQuery({
    queryKey: ['characteristics'],
    queryFn: async () => {
      const typedClient = new TypedApiClient(apiClient);
      return await typedClient.get('/api/characteristics', z.any());
    },
    select: (res: Record<string, unknown>) => {
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      return list as CharacteristicItem[];
    }
  });

  // ── Fetch units of measure for dropdown ──
  const { data: unitsData } = useQuery({
    queryKey: ['unitsOfMeasure', '__all__'],
    queryFn: async () => {
      const typedClient = new TypedApiClient(apiClient);
      return await typedClient.get('/api/units-of-measure', z.any(), {
        params: { all: true }
      });
    },
    select: (res: Record<string, unknown>) =>
      (Array.isArray(res) ? res : ((res as { data?: unknown[] })?.data ?? [])) as UnitOfMeasureItem[]
  });

  // ── Fetch item categories for dropdown ──
  const { data: itemCategoriesData } = useQuery({
    queryKey: ['itemCategories', '__tree__'],
    queryFn: async () => {
      const resp = await apiClient.get('/api/item-categories/tree');
      return (Array.isArray(resp.data) ? resp.data : (resp.data?.data ?? [])) as Array<{
        id: string;
        name: string;
        parentId: string | null;
      }>;
    }
  });

  // ── Fetch operation types for dropdown ──
  const { data: operationCategoriesData } = useQuery({
    queryKey: ['operationTypes', '__tree__'],
    queryFn: async () => {
      const resp = await apiClient.get('/external/v1/categories/operations');
      return (Array.isArray(resp.data) ? resp.data : (resp.data?.data ?? [])) as Array<{
        id: string;
        code: string;
        name: string;
        parentId: string | null;
      }>;
    }
  });

  const buildCategoryTree = useCallback((items: Array<{ id: string; name: string; parentId: string | null }>) => {
    interface TreeNode {
      key: string;
      title: string;
      value: string;
      children: TreeNode[];
    }
    const map = new Map<string, TreeNode>();
    const roots: TreeNode[] = [];
    for (const c of items) map.set(c.id, { key: c.id, title: c.name, value: c.id, children: [] });
    for (const c of items) {
      const node = map.get(c.id)!;
      if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.children.push(node);
      else roots.push(node);
    }
    return roots;
  }, []);

  const itemCategoryTreeData = useMemo(
    () => buildCategoryTree(itemCategoriesData ?? []),
    [itemCategoriesData, buildCategoryTree]
  );
  const operationCategoryTreeData = useMemo(
    () => buildCategoryTree(operationCategoriesData ?? []),
    [operationCategoriesData, buildCategoryTree]
  );

  const allCharacteristics = useMemo(() => characteristicsData ?? [], [characteristicsData]);

  // Frontend filtering: search + dataType + publishStatus + isActive
  const filteredData = useMemo(() => {
    let list = allCharacteristics;
    if (searchText) {
      const lower = searchText.toLowerCase();
      list = list.filter((item) => item.name.toLowerCase().includes(lower) || item.code.toLowerCase().includes(lower));
    }
    if (filterDataType) list = list.filter((item) => item.dataType === filterDataType);
    if (filterStatus) list = list.filter((item) => item.publishStatus === filterStatus);
    if (filterActive !== undefined) list = list.filter((item) => String(item.isActive) === filterActive);
    return list;
  }, [allCharacteristics, searchText, filterDataType, filterStatus, filterActive]);

  // 为 FormulaBuilder / ConditionBuilder 构建可用特征列表（排除正在编辑的自身）
  const formulaCharacteristics: FormulaCharacteristic[] = useMemo(
    () =>
      allCharacteristics
        .filter((c) => c.isActive && c.id !== charDrawer.record?.id)
        .map((c) => ({
          code: c.code,
          name: c.name,
          role: c.defaultRole ?? undefined
        })),
    [allCharacteristics, charDrawer.record?.id]
  );

  // ── Mutations ─────────────────────────────────────────────────

  // Option mutations
  const createOptMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const response = await apiClient.post('/api/characteristic-options', data);
      return response.data;
    },
    onSuccess: () => {
      message.success('选项创建成功');
      refetch();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    },
    onError: (err: Error) => message.error(`创建失败: ${err.message}`)
  });

  const updateOptMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const response = await apiClient.patch(`/api/characteristic-options/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      message.success('选项更新成功');
      refetch();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    },
    onError: (err: Error) => message.error(`更新失败: ${err.message}`)
  });

  const deleteOptMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.delete(`/api/characteristic-options/${id}`);
      return response.data;
    },
    onSuccess: () => {
      message.success('选项已删除');
      refetch();
    },
    onError: (err: Error) => message.error(`删除失败: ${err.message}`)
  });

  // ── Row selection config (matches ProCrudPage) ─────────────

  const rowSelection = useMemo(
    () => ({
      mode: 'multiRow' as const,
      checkboxes: true,
      headerCheckbox: true
    }),
    []
  );

  const selectionColumnDef = useMemo(
    () => ({
      pinned: 'left' as const,
      width: 30,
      maxWidth: 30,
      suppressMovable: true,
      lockPosition: true
    }),
    []
  );

  // ── Char CRUD handlers ────────────────────────────────────────
  const handleCreateChar = useCallback(() => {
    charForm.resetFields();
    charForm.setFieldsValue({ sortOrder: 0, isActive: true });
    setVisExpr('');
    setVisOp(undefined);
    setVisVal('');
    setCharDrawer({ open: true, mode: 'create' });
  }, [charForm]);

  const handleEditChar = useCallback(
    (record: CharacteristicItem) => {
      charForm.resetFields();
      charForm.setFieldsValue({
        name: record.name,
        dataType: record.dataType,
        unitId: record.unitId || undefined,
        itemCategoryId: record.itemCategoryId || undefined,
        operationCategoryId: record.operationCategoryId || undefined,
        sortOrder: record.sortOrder,
        description: record.description || '',
        minValue: record.minValue ?? undefined,
        maxValue: record.maxValue ?? undefined,
        precision: record.precision ?? undefined,
        pattern: record.pattern ?? undefined,
        maxLength: record.maxLength ?? undefined,
        allowedRoles: record.allowedRoles ?? ['FIXED', 'VARIANT'],
        defaultRole: record.defaultRole ?? undefined,
        derivedFormula: record.derivedFormula ?? '',
        formulaDescription: record.formulaDescription ?? '',
        referenceTarget: isPlainRecord(record.extensions) && typeof record.extensions.referenceTarget === 'string'
          ? record.extensions.referenceTarget
          : undefined,
        referenceScopeCode: isPlainRecord(record.extensions) &&
          isPlainRecord(record.extensions.referenceFilter) &&
          typeof (record.extensions.referenceFilter as Record<string, unknown>).parentCode === 'string'
          ? (record.extensions.referenceFilter as Record<string, string>).parentCode
          : undefined,
        referenceDisplayField: isPlainRecord(record.extensions) && typeof record.extensions.referenceDisplayField === 'string'
          ? record.extensions.referenceDisplayField
          : undefined,
        referenceValueField: isPlainRecord(record.extensions) && typeof record.extensions.referenceValueField === 'string'
          ? record.extensions.referenceValueField
          : undefined,
      });
      // visibilityRule 反序列化到独立 state
      const vr = record.visibilityRule;
      setVisExpr(vr?.expression ?? '');
      setVisOp(vr?.operator ?? undefined);
      setVisVal(vr?.value ?? '');
      setCharDrawer({ open: true, mode: 'edit', record });
    },
    [charForm]
  );

  const handleCharFormSubmit = useCallback(async () => {
    try {
      const values = await charForm.validateFields();
      const { unit, itemCategory, operationType, ...cleanValues } = values as Record<string, unknown>;
      void unit;
      void itemCategory;
      void operationType;
      if (charDrawer.mode === 'edit') {
        delete cleanValues.code;
      }
      // 确保清空分类时传 null 而非 undefined
      if (!cleanValues.itemCategoryId) cleanValues.itemCategoryId = null;
      if (!cleanValues.operationCategoryId) cleanValues.operationCategoryId = null;

      const dataType = typeof cleanValues.dataType === 'string' ? cleanValues.dataType : '';
      if (dataType === 'reference') {
        const referenceTarget = typeof cleanValues.referenceTarget === 'string'
          ? cleanValues.referenceTarget
          : '';
        // 候选范围：将用户选择的树节点 code 转为 referenceFilter.parentCode
        const scopeCode = typeof cleanValues.referenceScopeCode === 'string' && cleanValues.referenceScopeCode.trim()
          ? cleanValues.referenceScopeCode.trim()
          : undefined;
        const referenceFilter = scopeCode ? { parentCode: scopeCode } : undefined;
        const displayField = typeof cleanValues.referenceDisplayField === 'string' && cleanValues.referenceDisplayField.trim()
          ? cleanValues.referenceDisplayField.trim()
          : undefined;
        const valueField = typeof cleanValues.referenceValueField === 'string' && cleanValues.referenceValueField.trim()
          ? cleanValues.referenceValueField.trim()
          : undefined;
        cleanValues.extensions = {
          referenceTarget,
          ...(referenceFilter ? { referenceFilter } : {}),
          ...(displayField ? { referenceDisplayField: displayField } : {}),
          ...(valueField ? { referenceValueField: valueField } : {}),
        };
        delete cleanValues.referenceTarget;
        delete cleanValues.referenceScopeCode;
        delete cleanValues.referenceDisplayField;
        delete cleanValues.referenceValueField;
      } else {
        delete cleanValues.referenceTarget;
        delete cleanValues.referenceScopeCode;
        delete cleanValues.referenceDisplayField;
        delete cleanValues.referenceValueField;
      }

      // ── 派生公式：自动提取 dependsOnCodes ──
      const roles: string[] = (cleanValues.allowedRoles as string[]) ?? [];
      if (roles.includes('DERIVED') && cleanValues.derivedFormula) {
        cleanValues.dependsOnCodes = extractDependencies(cleanValues.derivedFormula as string);
      } else {
        // 未启用 DERIVED 或公式为空时清空公式字段
        cleanValues.derivedFormula = null;
        cleanValues.dependsOnCodes = [];
        cleanValues.formulaDescription = null;
      }

      // ── 条件可见性：从独立 state 序列化为 JSON ──
      if (visExpr || visOp || visVal) {
        cleanValues.visibilityRule = {
          expression: visExpr,
          operator: visOp,
          value: visVal
        };
      } else {
        cleanValues.visibilityRule = null;
      }

      if (charDrawer.mode === 'create') {
        await apiClient.post('/api/characteristics', cleanValues);
        message.success('属性创建成功');
      } else if (charDrawer.record) {
        await apiClient.patch(`/api/characteristics/${charDrawer.record.id}`, cleanValues);
        message.success('属性更新成功');
      }
      refetch();
      setCharDrawer({ open: false, mode: 'create' });
      charForm.resetFields();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        // antd 表单校验失败，字段级已显示错误提示
      } else {
        const apiErr = err as Error & { data?: { message?: string } };
        message.error(apiErr?.data?.message || apiErr?.message || '操作失败');
      }
    }
  }, [charForm, charDrawer, apiClient, message, refetch, visExpr, visOp, visVal]);

  // ── Toolbar batch action handlers ──────────────────────────────

  const handleBatchDelete = useCallback(() => {
    const ids = selectedRows.map((r) => r.id);
    const names = selectedRows.map((r) => r.name).join('、');
    confirmDeleteWithAck({
      modal,
      content: `确定要删除以下 ${ids.length} 个属性吗？${names}`,
      onOk: async () => {
        try {
          const res = await apiClient.post('/api/characteristics/batch-delete', { ids });
          message.success(`已删除 ${res.data?.deleted ?? ids.length} 个属性`);
          refetch();
          setSelectedRows([]);
          gridRef.current?.getApi()?.api.deselectAll();
        } catch (err) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '删除失败');
        }
      }
    });
  }, [selectedRows, apiClient, message, refetch, modal]);

  const handleToggleActive = useCallback(async () => {
    const target = selectedRows[0];
    if (!target) return;
    try {
      await apiClient.patch(`/api/characteristics/${target.id}/toggle-active`);
      message.success(target.isActive ? '已停用' : '已启用');
      refetch();
      setSelectedRows([]);
      gridRef.current?.getApi()?.api.deselectAll();
    } catch (err) {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '操作失败');
    }
  }, [selectedRows, apiClient, message, refetch]);

  const handleRevertToDraft = useCallback(async () => {
    const targets = selectedRows.filter((r) => r.publishStatus && r.publishStatus !== 'DRAFT');
    if (targets.length === 0) return;
    try {
      for (const t of targets) {
        await apiClient.post(`/api/characteristics/${t.id}/revert-to-draft`);
      }
      message.success('已撤回到草稿状态');
      refetch();
      setSelectedRows([]);
      gridRef.current?.getApi()?.api.deselectAll();
    } catch (err) {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '撤回失败');
    }
  }, [selectedRows, apiClient, message, refetch]);

  // ── Option CRUD handlers ──────────────────────────────────────
  const handleOpenOptList = useCallback((record: CharacteristicItem) => {
    setOptListDrawer({
      open: true,
      characteristicId: record.id,
      characteristicName: record.name
    });
  }, []);

  const handleCreateOpt = useCallback(
    (characteristicId: string) => {
      optForm.resetFields();
      optForm.setFieldsValue({ characteristicId, sortOrder: 0 });
      setOptDrawer({ open: true, mode: 'create', characteristicId });
    },
    [optForm]
  );

  const handleEditOpt = useCallback(
    (record: CharacteristicOptionItem) => {
      optForm.resetFields();
      optForm.setFieldsValue({
        valueCode: record.valueCode,
        valueDisplay: record.valueDisplay,
        sortOrder: record.sortOrder,
        enableDrawing: record.enableDrawing ?? false
      });
      setOptDrawer({
        open: true,
        mode: 'edit',
        characteristicId: record.characteristicId,
        record
      });
    },
    [optForm]
  );

  const handleDeleteOpt = useCallback(
    (record: CharacteristicOptionItem) => {
      confirmDeleteWithAck({
        modal,
        content: `确定要删除选项"${record.valueDisplay}"吗？此操作不可撤销。`,
        onOk: () => deleteOptMutation.mutateAsync(record.id)
      });
    },
    [modal, deleteOptMutation]
  );

  const handleOptFormSubmit = useCallback(async () => {
    try {
      const values = await optForm.validateFields();
      if (optDrawer.mode === 'create') {
        // 新模式：只传 characteristicId + value，后端自动生成 valueCode/valueDisplay/sortOrder
        await apiClient.post('/api/characteristic-options', {
          characteristicId: optDrawer.characteristicId,
          value: values.value,
          enableDrawing: values.enableDrawing
        });
      } else if (optDrawer.record) {
        await apiClient.patch(`/api/characteristic-options/${optDrawer.record.id}`, values);
      }
      refetch();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        // antd 表单校验失败，字段级已显示错误提示
      } else {
        const apiErr = err as Error & { data?: { message?: string } };
        message.error(apiErr?.data?.message || '选项操作失败');
      }
    }
  }, [optForm, optDrawer, apiClient, refetch, message]);

  // ── Column Definitions ────────────────────────────────────────

  const columnDefs = useMemo<ColDef<CharacteristicItem>[]>(
    () => [
      {
        field: 'name',
        headerName: '特征',
        flex: 2,
        minWidth: 200,
        sortable: true,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const item = params.data;
          if (!item) return null;
          const hasOptions =
            (item.dataType === 'enum' || item.dataType === 'drawing') && (item.options?.length ?? 0) > 0;
          return (
            <div className={styles.flexCol}>
              <span className={styles.flexAlign}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 20,
                    height: 20,
                    borderRadius: 4,
                    background: dt.layer01,
                    color: dt.textPlaceholder,
                    fontSize: 11,
                    fontWeight: dt.fontWeightSemibold
                  }}
                >
                  {TYPE_ICONS[item.dataType] || '?'}
                </span>
                <span className={styles.weight500}>{item.name}</span>
                {hasOptions && (
                  <Tag color='blue' className={styles.margin0}>
                    {item.options!.length}选项
                  </Tag>
                )}
              </span>
              <span
                style={{
                  fontFamily: 'monospace',
                  fontSize: dt.fontSizeCaption,
                  color: dt.textPlaceholder,
                  paddingLeft: dt.spacing06
                }}
              >
                {item.code}
              </span>
            </div>
          );
        }
      },
      {
        field: 'dataType',
        headerName: '数据类型',
        width: 100,
        valueFormatter: (params) => DATA_TYPE_LABELS[params.value] || params.value || '-'
      },
      {
        field: 'unit',
        headerName: '单位',
        width: 80,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const unit = params.data?.unit;
          if (!unit?.name && !unit?.symbol) return '-';
          return (
            <NavigableLink
              tabKey='units-of-measure'
              tabLabel='计量单位'
              componentKey='UnitsOfMeasurePage'
              stopPropagation
            >
              {unit.symbol || unit.name}
            </NavigableLink>
          );
        }
      },
      {
        field: 'itemCategory',
        headerName: '归属分类',
        width: 180,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const iCat = params.data?.itemCategory;
          const oCat = params.data?.operationType;
          if (!iCat?.name && !oCat?.name) return <span style={{ color: dt.textPlaceholder }}>全局</span>;
          return (
            <span
              style={{
                display: 'flex',
                gap: dt.spacing02,
                alignItems: 'center'
              }}
            >
              {iCat?.name && (
                <NavigableLink tabKey='items' tabLabel='物料定义' componentKey='ItemsPage' stopPropagation>
                  {iCat.name}
                </NavigableLink>
              )}
              {iCat?.name && oCat?.name && <span style={{ color: dt.textPlaceholder }}>/</span>}
              {oCat?.name && (
                <NavigableLink tabKey='operations' tabLabel='工序管理' componentKey='OperationsPage' stopPropagation>
                  {oCat.name}
                </NavigableLink>
              )}
            </span>
          );
        }
      },
      {
        headerName: '绑定',
        width: 100,
        sortable: false,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const targets = params.data?.associatedTargets;
          if (!targets?.length) return <span style={{ color: dt.textPlaceholder }}>—</span>;
          return (
            <Tooltip title={targets.map((t) => t.targetName).join('、')}>
              <Tag color='blue' className={styles.margin0}>
                {targets.length} 个分类
              </Tag>
            </Tooltip>
          );
        }
      },
      {
        field: 'publishStatus',
        headerName: '状态',
        width: 100,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const item = params.data;
          if (!item) return null;
          const statusMap: Record<string, { text: string; color: string }> = {
            PUBLISHED: { text: '已发布', color: 'green' },
            DRAFT: { text: '草稿', color: 'orange' },
            ARCHIVED: { text: '已归档', color: 'default' },
            DEPRECATED: { text: '已废弃', color: 'red' }
          };
          const cfg = statusMap[item.publishStatus ?? ''] || {
            text: item.publishStatus || '-',
            color: 'default'
          };
          return (
            <span className={styles.flexAlign}>
              <Tag color={cfg.color} className={styles.margin0}>
                {cfg.text}
              </Tag>
              {!item.isActive && (
                <Tag color='default' className={styles.margin0}>
                  停用
                </Tag>
              )}
            </span>
          );
        }
      },
      {
        ...ACTION_COL_DEFAULTS,
        width: 60,
        cellRenderer: (params: ICellRendererParams<CharacteristicItem>) => {
          const item = params.data;
          if (!item || (item.dataType !== 'enum' && item.dataType !== 'drawing')) return null;
          return (
            <Tooltip title='管理选项值'>
              <Button
                type='text'
                size='small'
                icon={<SettingOutlined />}
                style={{ color: dt.linkPrimaryHover }}
                onClick={() => handleOpenOptList(item)}
              />
            </Tooltip>
          );
        }
      }
    ],
    [handleOpenOptList]
  );

  const defaultColDef = useMemo<ColDef<CharacteristicItem>>(
    () => ({ sortable: true, resizable: true, filter: false }),
    []
  );

  return (
    <div className={styles.pageWrapper}>
            <div className='page-panels-layout'>
              <div style={containerStyle}>
                {/* Header */}
                <div
                  style={{
                    padding: '16px 24px',
                    borderBottom: `1px solid ${dt.borderSubtle}`
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: dt.spacing03
                    }}
                  >
                    <span
                      style={{
                        fontSize: dt.fontSizeBodyLg,
                        fontWeight: dt.fontWeightSemibold,
                        fontFamily: dt.fontFamily
                      }}
                    >
                      特征定义
                    </span>
                    <span
                      style={{
                        fontSize: dt.fontSizeCaption,
                        color: dt.textPlaceholder
                      }}
                    >
                      定义物料可使用的属性及其数据类型 · 共 {allCharacteristics.length} 个
                    </span>
                  </div>

                  {/* Filters Row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: dt.spacing03,
                      marginTop: dt.spacing04
                    }}
                  >
                    <Input
                      prefix={<SearchOutlined />}
                      placeholder='搜索名称或编码...'
                      allowClear
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      className={styles.w240}
                    />
                    <Select
                      placeholder='数据类型'
                      allowClear
                      value={filterDataType}
                      options={Object.entries(DATA_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                      onChange={(val) => setFilterDataType(val)}
                      className={styles.w120}
                    />
                    <Select
                      placeholder='发布状态'
                      allowClear
                      value={filterStatus}
                      options={[
                        { value: 'PUBLISHED', label: '已发布' },
                        { value: 'DRAFT', label: '草稿' },
                        { value: 'ARCHIVED', label: '已归档' }
                      ]}
                      onChange={(val) => setFilterStatus(val)}
                      className={styles.w120}
                    />
                    <Select
                      placeholder='启用状态'
                      allowClear
                      value={filterActive}
                      options={[
                        { value: 'true', label: '启用' },
                        { value: 'false', label: '停用' }
                      ]}
                      onChange={(val) => setFilterActive(val)}
                      className={styles.w100}
                    />
                  </div>

                  {/* Toolbar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: dt.spacing03,
                      padding: '10px 0'
                    }}
                  >
                    <Button type='primary' icon={<PlusOutlined />} onClick={handleCreateChar}>
                      新建
                    </Button>
                    <Button
                      icon={<EditOutlined />}
                      disabled={selectedRows.length !== 1}
                      onClick={() => selectedRows[0] && handleEditChar(selectedRows[0])}
                    >
                      {`编辑 (${selectedRows.length})`}
                    </Button>
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      disabled={selectedRows.length === 0}
                      onClick={handleBatchDelete}
                    >
                      {`删除 (${selectedRows.length})`}
                    </Button>
                    <Button
                      icon={<LinkOutlined />}
                      disabled={selectedRows.length === 0}
                      onClick={() => setBatchBindOpen(true)}
                    >
                      {`批量绑定 (${selectedRows.length})`}
                    </Button>
                    <Button disabled={selectedRows.length !== 1} onClick={handleToggleActive}>
                      {`启用/停用 (${selectedRows.length})`}
                    </Button>
                    {selectedRows.some((r) => r.publishStatus && r.publishStatus !== 'DRAFT') && (
                      <Button icon={<UndoOutlined />} onClick={handleRevertToDraft}>
                        撤回到草稿
                      </Button>
                    )}
                  </div>
                </div>

                {/* Grid */}
                <div className={styles.padded}>
                  {isLoading ? (
                    <div className={styles.flexCenter}>
                      <Spin />
                    </div>
                  ) : allCharacteristics.length === 0 ? (
                    <div className={styles.flexCenter}>
                      <Empty description='暂无特征定义' image={Empty.PRESENTED_IMAGE_SIMPLE} />
                    </div>
                  ) : (
                    <AgGridCrudPage<CharacteristicItem>
                      ref={gridRef}
                      rowData={filteredData}
                      columnDefs={columnDefs}
                      defaultColDef={defaultColDef}
                      rowSelection={rowSelection}
                      selectionColumnDef={selectionColumnDef}
                      onSelectionChange={setSelectedRows}
                      onRowClicked={(e) => {
                        if (e.data) setDetailItem(e.data);
                      }}
                      rowHeight={dt.gridRowHeight}
                      headerHeight={dt.gridHeaderHeight}
                      getRowId={(params) => params.data.id}
                      suppressCellFocus
                      autoSizeStrategy={{ type: 'fitGridWidth' }}
                      showToolbar={false}
                    />
                  )}
                </div>
              </div>

              {/* ── Characteristic Create/Edit Modal（居中横向布局） ── */}
              <Modal
                title={charDrawer.mode === 'create' ? '新增属性' : '编辑属性'}
                open={charDrawer.open}
                onCancel={() => {
                  setCharDrawer({ open: false, mode: 'create' });
                  charForm.resetFields();
                }}
                width={576}
                forceRender
                footer={
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: dt.spacing03
                    }}
                  >
                    <Button
                      onClick={() => {
                        setCharDrawer({ open: false, mode: 'create' });
                        charForm.resetFields();
                      }}
                    >
                      取消
                    </Button>
                    <Button type='primary' onClick={handleCharFormSubmit}>
                      {charDrawer.mode === 'create' ? '创建' : '保存'}
                    </Button>
                  </div>
                }
              >
                <Form form={charForm} layout='vertical' initialValues={{ sortOrder: 0, isActive: true }}>
                  {/* ── 基本信息（3列网格） ── */}
                  <div className={styles.gridContainer}>
                    {charDrawer.mode === 'edit' && (
                      <Form.Item label='属性编码'>
                        <div
                          style={{
                            fontSize: dt.fontSizeBody,
                            padding: `${dt.spacing02}px 0`,
                            fontFamily: dt.fontFamilyMono
                          }}
                        >
                          {charDrawer.record?.code || '-'}
                        </div>
                      </Form.Item>
                    )}
                    <Form.Item
                      name='name'
                      label='属性名称'
                      rules={[
                        { required: true, message: '请输入属性名称' },
                        { max: 60, message: '最多60个字符' }
                      ]}
                    >
                      <Input placeholder='如: 颜色、厚度' />
                    </Form.Item>
                    <Form.Item name='dataType' label='数据类型' rules={[{ required: true, message: '请选择数据类型' }]}>
                      <Select
                        options={[...DATA_TYPE_OPTIONS]}
                        placeholder='选择数据类型'
                        onChange={() => {
                          charForm.setFieldsValue({
                            minValue: undefined,
                            maxValue: undefined,
                            precision: undefined,
                            pattern: undefined,
                            maxLength: undefined
                          });
                        }}
                      />
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate={(prev, cur) => prev.dataType !== cur.dataType || prev.referenceTarget !== cur.referenceTarget}>
                      {({ getFieldValue }) => {
                        const dataType = getFieldValue('dataType');
                        const refTarget = getFieldValue('referenceTarget') as string | undefined;
                        if (dataType !== 'reference') return null;
                        return (
                          <>
                            <Form.Item
                              name='referenceTarget'
                              label='引用目标对象'
                              rules={[{ required: true, message: '请选择引用目标对象' }]}
                            >
                              <Select
                                showSearch={{ optionFilterProp: 'label' }}
                                options={[...REFERENCE_TARGET_OPTIONS]}
                                placeholder='选择可引用的对象类型'
                                onChange={() => {
                                  charForm.setFieldsValue({
                                    referenceScopeCode: undefined,
                                  });
                                }}
                              />
                            </Form.Item>
                            {refTarget && (
                              <ReferenceConfigFields referenceTarget={refTarget} />
                            )}
                          </>
                        );
                      }}
                    </Form.Item>
                    <Form.Item name='unitId' label='计量单位'>
                      <Select
                        allowClear
                        placeholder='可选'
                        showSearch={{ optionFilterProp: 'label' }}
                        options={(unitsData || []).map((u: UnitOfMeasureItem) => ({
                          label: `${u.symbol || u.name} (${u.code})`,
                          value: u.id
                        }))}
                      />
                    </Form.Item>
                    <Form.Item name='itemCategoryId' label='物料分类'>
                      <TreeSelect
                        allowClear
                        placeholder='不限物料分类'
                        treeData={itemCategoryTreeData}
                        treeDefaultExpandAll
                        showSearch={{ treeNodeFilterProp: 'title' }}
                        className={styles.w1002}
                      />
                    </Form.Item>
                    <Form.Item name='operationCategoryId' label='工序分类'>
                      <TreeSelect
                        allowClear
                        placeholder='不限工序分类'
                        treeData={operationCategoryTreeData}
                        treeDefaultExpandAll
                        showSearch={{ treeNodeFilterProp: 'title' }}
                        className={styles.w1002}
                      />
                    </Form.Item>
                    <Form.Item name='sortOrder' label='排序号' rules={[{ required: true, message: '请输入排序号' }]}>
                      <InputNumber min={0} className={styles.w1002} />
                    </Form.Item>
                    <Form.Item name='description' label='描述'>
                      <Input placeholder='属性描述（可选）' />
                    </Form.Item>
                  </div>

                  {/* ── 验证规则（条件显示） ── */}
                  <Form.Item noStyle shouldUpdate={(prev, cur) => prev.dataType !== cur.dataType}>
                    {({ getFieldValue }) => {
                      const dataType = getFieldValue('dataType');
                      const showNumeric = dataType === 'number' || dataType === 'integer';
                      const showText = dataType === 'string' || dataType === 'text';
                      if (!showNumeric && !showText) return null;
                      return (
                        <>
                          <Divider
                            titlePlacement='left'
                            style={{
                              fontSize: dt.gridFontSize,
                              color: dt.textPlaceholder,
                              margin: '8px 0 12px'
                            }}
                          >
                            验证规则
                          </Divider>
                          <div className={styles.gridContainer}>
                            {showNumeric && (
                              <>
                                <Form.Item name='minValue' label='最小值'>
                                  <InputNumber className={styles.w1002} placeholder='无限制' />
                                </Form.Item>
                                <Form.Item name='maxValue' label='最大值'>
                                  <InputNumber className={styles.w1002} placeholder='无限制' />
                                </Form.Item>
                                {dataType === 'number' && (
                                  <Form.Item name='precision' label='小数精度'>
                                    <InputNumber min={0} max={10} className={styles.w1002} placeholder='0~10' />
                                  </Form.Item>
                                )}
                              </>
                            )}
                            {showText && (
                              <>
                                <Form.Item name='pattern' label='正则校验'>
                                  <Input style={{ fontFamily: dt.fontFamilyMono }} placeholder='如: ^[A-Z]{2,}$' />
                                </Form.Item>
                                <Form.Item name='maxLength' label='最大长度'>
                                  <InputNumber min={1} className={styles.w1002} placeholder='无限制' />
                                </Form.Item>
                              </>
                            )}
                          </div>
                        </>
                      );
                    }}
                  </Form.Item>

                  {/* ── 角色约束 ── */}
                  <Divider
                    titlePlacement='left'
                    style={{
                      fontSize: dt.gridFontSize,
                      color: dt.textPlaceholder,
                      margin: '8px 0 12px'
                    }}
                  >
                    角色约束
                  </Divider>
                  <div className={styles.gridContainer}>
                    <Form.Item
                      name='allowedRoles'
                      label='允许的角色'
                      rules={[{ required: true, message: '至少选择一种角色' }]}
                    >
                      <Select
                        mode='multiple'
                        options={ROLE_OPTIONS.map((r) => ({
                          label: r.label,
                          value: r.value
                        }))}
                        placeholder='选择角色'
                        onChange={(vals: string[]) => {
                          const curDefault = charForm.getFieldValue('defaultRole');
                          if (curDefault && !vals.includes(curDefault)) {
                            charForm.setFieldsValue({ defaultRole: undefined });
                          }
                        }}
                      />
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate={(prev, cur) => prev.allowedRoles !== cur.allowedRoles}>
                      {({ getFieldValue }) => {
                        const allowed: string[] = getFieldValue('allowedRoles') ?? [];
                        if (allowed.length === 0) return null;
                        const filteredOpts = ROLE_OPTIONS.filter((r) => allowed.includes(r.value));
                        return (
                          <Form.Item name='defaultRole' label='默认角色'>
                            <Select
                              allowClear
                              options={filteredOpts.map((r) => ({
                                label: r.label,
                                value: r.value
                              }))}
                              placeholder='不指定'
                            />
                          </Form.Item>
                        );
                      }}
                    </Form.Item>
                  </div>

                  {/* ── 条件可见性 ── */}
                  <Divider
                    titlePlacement='left'
                    style={{
                      fontSize: dt.gridFontSize,
                      color: dt.textPlaceholder,
                      margin: '8px 0 12px'
                    }}
                  >
                    条件可见性
                  </Divider>
                  <Form.Item label='可见性规则' extra='留空表示始终可见'>
                    <ConditionBuilder
                      characteristics={formulaCharacteristics}
                      expressionValue={visExpr}
                      operatorValue={visOp}
                      rightValue={visVal}
                      onExpressionChange={setVisExpr}
                      onOperatorChange={setVisOp}
                      onRightChange={setVisVal}
                    />
                  </Form.Item>

                  {/* ── 派生公式（条件显示） ── */}
                  <Form.Item noStyle shouldUpdate={(prev, cur) => prev.allowedRoles !== cur.allowedRoles}>
                    {({ getFieldValue }) => {
                      const allowed: string[] = getFieldValue('allowedRoles') ?? [];
                      if (!allowed.includes('DERIVED')) return null;
                      return (
                        <>
                          <Divider
                            titlePlacement='left'
                            style={{
                              fontSize: dt.gridFontSize,
                              color: dt.textPlaceholder,
                              margin: '8px 0 12px'
                            }}
                          >
                            派生公式模板
                          </Divider>
                          <Form.Item name='derivedFormula' label='公式表达式'>
                            <FormulaBuilder
                              characteristics={formulaCharacteristics}
                              placeholder='点击上方特征按钮插入变量，或直接输入公式'
                            />
                          </Form.Item>
                          <Form.Item noStyle shouldUpdate={(prev, cur) => prev.derivedFormula !== cur.derivedFormula}>
                            {({ getFieldValue: gfv }) => {
                              const formula: string = gfv('derivedFormula') ?? '';
                              const deps = formula ? extractDependencies(formula) : [];
                              const nameMap = new Map(formulaCharacteristics.map((c) => [c.code, c.name]));
                              return (
                                <Form.Item label='依赖属性'>
                                  {deps.length > 0 ? (
                                    <div
                                      style={{
                                        display: 'flex',
                                        gap: dt.spacing02,
                                        flexWrap: 'wrap'
                                      }}
                                    >
                                      {deps.map((code) => (
                                        <Tag key={code} color='blue'>
                                          {nameMap.get(code) ?? code}
                                        </Tag>
                                      ))}
                                    </div>
                                  ) : (
                                    <span
                                      style={{
                                        color: dt.textPlaceholder,
                                        fontSize: dt.fontSizeCaption
                                      }}
                                    >
                                      无依赖（请在公式中引用特征变量）
                                    </span>
                                  )}
                                </Form.Item>
                              );
                            }}
                          </Form.Item>
                          <Form.Item name='formulaDescription' label='公式说明'>
                            <Input placeholder='如: 面积计算' />
                          </Form.Item>
                        </>
                      );
                    }}
                  </Form.Item>
                </Form>
              </Modal>
              <Modal
                title={`管理选项 — ${optListDrawer.characteristicName || ''}`}
                open={optListDrawer.open}
                onCancel={() => setOptListDrawer({ open: false })}
                width={432}
                centered
                styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
                footer={null}
              >
                <div
                  style={{
                    marginBottom: dt.spacing04,
                    display: 'flex',
                    justifyContent: 'flex-end'
                  }}
                >
                  <Button
                    type='primary'
                    icon={<PlusOutlined />}
                    onClick={() => optListDrawer.characteristicId && handleCreateOpt(optListDrawer.characteristicId)}
                  >
                    新增选项
                  </Button>
                </div>
                {(() => {
                  const char = allCharacteristics.find((c) => c.id === optListDrawer.characteristicId);
                  const opts = char?.options ?? [];
                  const sortedOpts = [...opts].sort((a, b) => a.sortOrder - b.sortOrder);
                  const isDrawingType = char?.dataType === 'drawing';

                  // Build dynamic column defs
                  const optColumns: ColDef<CharacteristicOptionItem>[] = [
                    {
                      field: 'valueCode',
                      headerName: '值编码',
                      width: 120,
                      cellStyle: { fontFamily: dt.fontFamilyMono }
                    },
                    {
                      field: 'valueDisplay',
                      headerName: '显示名称',
                      flex: 1,
                      minWidth: 100
                    },
                    { field: 'sortOrder', headerName: '排序', width: 70 },
                    {
                      field: 'isActive',
                      headerName: '状态',
                      width: 70,
                      cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) =>
                        params.data?.isActive ? (
                          <Tag color='green' className={styles.margin0}>
                            启用
                          </Tag>
                        ) : (
                          <Tag className={styles.margin0}>停用</Tag>
                        )
                    }
                  ];
                  if (isDrawingType) {
                    optColumns.splice(3, 0, {
                      field: 'enableDrawing',
                      headerName: '绘图',
                      width: 70,
                      cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) => {
                        if (!params.data) return null;
                        return params.data.enableDrawing ? (
                          <Tag color='blue' className={styles.margin0}>
                            开启
                          </Tag>
                        ) : (
                          <Tag style={{ margin: 0, color: dt.textPlaceholder }}>关闭</Tag>
                        );
                      }
                    });
                  }
                  optColumns.push({
                    headerName: '操作',
                    width: 80,
                    sortable: false,
                    resizable: false,
                    cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) => {
                      const opt = params.data;
                      if (!opt) return null;
                      return (
                        <Space size={4}>
                          <Tooltip title='编辑'>
                            <Button
                              type='text'
                              size='small'
                              icon={<EditOutlined />}
                              onClick={() => handleEditOpt(opt)}
                            />
                          </Tooltip>
                          <Tooltip title='删除'>
                            <Button
                              type='text'
                              size='small'
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => handleDeleteOpt(opt)}
                            />
                          </Tooltip>
                        </Space>
                      );
                    }
                  });

                  return (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: dt.spacing05
                      }}
                    >
                      {/* Options AG Grid */}
                      <div>
                        <div
                          style={{
                            fontSize: dt.gridFontSize,
                            fontWeight: dt.fontWeightSemibold,
                            marginBottom: dt.spacing03
                          }}
                        >
                          选项列表
                        </div>
                        {sortedOpts.length === 0 ? (
                          <Empty description='暂无选项' image={Empty.PRESENTED_IMAGE_SIMPLE} />
                        ) : (
                          <div
                            style={{
                              height: Math.min(sortedOpts.length * dt.gridRowHeight + dt.gridHeaderHeight, 300)
                            }}
                          >
                            <AgGridCrudPage<CharacteristicOptionItem>
                              rowData={sortedOpts}
                              columnDefs={optColumns}
                              defaultColDef={{
                                sortable: true,
                                resizable: true
                              }}
                              rowHeight={dt.gridRowHeight}
                              headerHeight={dt.gridHeaderHeight}
                              getRowId={(params) => params.data.id}
                              suppressCellFocus
                              showToolbar={false}
                              enableRowSelection={false}
                            />
                          </div>
                        )}
                      </div>

                      {/* Reverse reference: items using this characteristic (R4-3) */}
                      <div>
                        <div
                          style={{
                            fontSize: dt.gridFontSize,
                            fontWeight: dt.fontWeightSemibold,
                            marginBottom: dt.spacing03
                          }}
                        >
                          使用该属性的物料
                        </div>
                        <ItemsUsingCharacteristic characteristicId={optListDrawer.characteristicId} />
                      </div>
                    </div>
                  );
                })()}
              </Modal>

              {/* ── Option Create/Edit Modal ── */}
              <Modal
                title={optDrawer.mode === 'create' ? '新增属性选项' : '编辑属性选项'}
                open={optDrawer.open}
                onCancel={() => {
                  setOptDrawer({ open: false, mode: 'create' });
                  optForm.resetFields();
                }}
                width={312}
                forceRender
                centered
                styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
                footer={
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: dt.spacing03
                    }}
                  >
                    <Button
                      onClick={() => {
                        setOptDrawer({ open: false, mode: 'create' });
                        optForm.resetFields();
                      }}
                    >
                      取消
                    </Button>
                    <Button
                      type='primary'
                      onClick={handleOptFormSubmit}
                      loading={createOptMutation.isPending || updateOptMutation.isPending}
                    >
                      {optDrawer.mode === 'create' ? '创建' : '保存'}
                    </Button>
                  </div>
                }
              >
                <Form form={optForm} layout='vertical'>
                  {optDrawer.mode === 'create' ? (
                    <>
                      {/* 创建模式：单一 value 输入，后端根据特征 dataType 自动生成 valueCode/valueDisplay/sortOrder */}
                      {(() => {
                        const char = allCharacteristics.find((c) => c.id === optDrawer.characteristicId);
                        const isNumeric = (char?.dataType === 'integer' || char?.dataType === 'number') && char?.unitId;
                        const unitCode = char?.unit?.code ?? '';
                        return (
                          <Form.Item
                            name='value'
                            label={isNumeric ? '数值' : '选项名称'}
                            rules={[
                              {
                                required: true,
                                message: isNumeric ? '请输入数值' : '请输入选项名称'
                              },
                              { max: 60, message: '最多60个字符' }
                            ]}
                            extra={
                              isNumeric
                                ? `将自动生成编码和显示名（如 5 → 5${unitCode}）`
                                : '将自动生成编码（如 OPT-001）'
                            }
                          >
                            <Input
                              placeholder={isNumeric ? `如: 5（单位: ${unitCode}）` : '如: 红色、矩形'}
                              suffix={isNumeric ? unitCode : undefined}
                            />
                          </Form.Item>
                        );
                      })()}
                      {(() => {
                        const char = allCharacteristics.find((c) => c.id === optDrawer.characteristicId);
                        return char?.dataType === 'drawing' ? (
                          <Form.Item name='enableDrawing' label='开启绘图' extra='开启后，选择该选项时需上传绘图'>
                            <Select
                              options={[
                                { label: '开启', value: true },
                                { label: '关闭', value: false }
                              ]}
                              placeholder='选择是否开启绘图'
                            />
                          </Form.Item>
                        ) : null;
                      })()}
                    </>
                  ) : (
                    <>
                      {/* 编辑模式：保留原有字段，直接编辑 */}
                      <Form.Item
                        name='valueCode'
                        label='值编码'
                        rules={[
                          { required: true, message: '请输入值编码' },
                          { max: 60, message: '最多60个字符' }
                        ]}
                      >
                        <Input placeholder='如: RED, BLUE' />
                      </Form.Item>
                      <Form.Item
                        name='valueDisplay'
                        label='显示名称'
                        rules={[
                          { required: true, message: '请输入显示名称' },
                          { max: 60, message: '最多60个字符' }
                        ]}
                      >
                        <Input placeholder='如: 红色、蓝色' />
                      </Form.Item>
                      <Form.Item name='sortOrder' label='排序号' rules={[{ required: true, message: '请输入排序号' }]}>
                        <InputNumber min={0} className={styles.w1002} />
                      </Form.Item>
                      {(() => {
                        const char = allCharacteristics.find((c) => c.id === optDrawer.characteristicId);
                        return char?.dataType === 'drawing' ? (
                          <Form.Item name='enableDrawing' label='开启绘图' extra='开启后，选择该选项时需上传绘图'>
                            <Select
                              options={[
                                { label: '开启', value: true },
                                { label: '关闭', value: false }
                              ]}
                              placeholder='选择是否开启绘图'
                            />
                          </Form.Item>
                        ) : null;
                      })()}
                    </>
                  )}
                </Form>
              </Modal>

              {/* ── Detail Drawer（点击行展开） ── */}
              <Drawer
                title={detailItem?.name ?? '特征详情'}
                open={!!detailItem}
                onClose={() => setDetailItem(null)}
                size={360}
                styles={{ body: { padding: '16px 24px' } }}
              >
                {detailItem && (
                  <div className={styles.flexCol2}>
                    {/* 基本信息 */}
                    <div>
                      <div className={styles.weight600}>{detailItem.name}</div>
                      <div
                        style={{
                          fontFamily: 'monospace',
                          fontSize: dt.fontSizeCaption,
                          color: dt.textPlaceholder
                        }}
                      >
                        {detailItem.code}
                      </div>
                      {detailItem.description && (
                        <div
                          style={{
                            marginTop: dt.spacing03,
                            color: dt.textSecondary,
                            fontSize: dt.fontSizeBody
                          }}
                        >
                          {detailItem.description}
                        </div>
                      )}
                    </div>

                    <Divider className={styles.margin8px0} />

                    {/* 数据配置 */}
                    <div className={styles.gridContainer2}>
                      <div>
                        <div
                          style={{
                            fontSize: dt.fontSizeCaption,
                            color: dt.textPlaceholder,
                            marginBottom: dt.spacing01
                          }}
                        >
                          数据类型
                        </div>
                        <div>{DATA_TYPE_LABELS[detailItem.dataType] || detailItem.dataType}</div>
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: dt.fontSizeCaption,
                            color: dt.textPlaceholder,
                            marginBottom: dt.spacing01
                          }}
                        >
                          计量单位
                        </div>
                        <div>{detailItem.unit?.symbol || detailItem.unit?.name || '—'}</div>
                      </div>
                      {detailItem.minValue != null && (
                        <div>
                          <div
                            style={{
                              fontSize: dt.fontSizeCaption,
                              color: dt.textPlaceholder,
                              marginBottom: dt.spacing01
                            }}
                          >
                            最小值
                          </div>
                          <div>{detailItem.minValue}</div>
                        </div>
                      )}
                      {detailItem.maxValue != null && (
                        <div>
                          <div
                            style={{
                              fontSize: dt.fontSizeCaption,
                              color: dt.textPlaceholder,
                              marginBottom: dt.spacing01
                            }}
                          >
                            最大值
                          </div>
                          <div>{detailItem.maxValue}</div>
                        </div>
                      )}
                      {detailItem.precision != null && (
                        <div>
                          <div
                            style={{
                              fontSize: dt.fontSizeCaption,
                              color: dt.textPlaceholder,
                              marginBottom: dt.spacing01
                            }}
                          >
                            精度
                          </div>
                          <div>{detailItem.precision}</div>
                        </div>
                      )}
                      {detailItem.pattern && (
                        <div>
                          <div
                            style={{
                              fontSize: dt.fontSizeCaption,
                              color: dt.textPlaceholder,
                              marginBottom: dt.spacing01
                            }}
                          >
                            正则校验
                          </div>
                          <div className={styles.styled}>{detailItem.pattern}</div>
                        </div>
                      )}
                      {detailItem.maxLength != null && (
                        <div>
                          <div
                            style={{
                              fontSize: dt.fontSizeCaption,
                              color: dt.textPlaceholder,
                              marginBottom: dt.spacing01
                            }}
                          >
                            最大长度
                          </div>
                          <div>{detailItem.maxLength}</div>
                        </div>
                      )}
                      <div>
                        <div
                          style={{
                            fontSize: dt.fontSizeCaption,
                            color: dt.textPlaceholder,
                            marginBottom: dt.spacing01
                          }}
                        >
                          排序号
                        </div>
                        <div>{detailItem.sortOrder}</div>
                      </div>
                    </div>

                    <Divider className={styles.margin8px0} />

                    {/* 角色约束 */}
                    <div>
                      <div
                        style={{
                          fontSize: dt.fontSizeCaption,
                          color: dt.textPlaceholder,
                          marginBottom: dt.spacing025
                        }}
                      >
                        角色约束
                      </div>
                      <div className={styles.flexRow}>
                        {(detailItem.allowedRoles ?? ['FIXED', 'VARIANT']).map((role) => {
                          const roleLabels: Record<string, { text: string; color: string }> = {
                            FIXED: { text: '固定值', color: 'blue' },
                            VARIANT: { text: '变体', color: 'green' },
                            DERIVED: { text: '派生', color: 'purple' },
                            COMPUTED: { text: '计算固定', color: 'orange' },
                          };
                          const cfg = roleLabels[role] || {
                            text: role,
                            color: 'default'
                          };
                          return (
                            <Tag key={role} color={cfg.color}>
                              {cfg.text}
                            </Tag>
                          );
                        })}
                      </div>
                    </div>

                    <Divider className={styles.margin8px0} />

                    {/* 已绑定对象 */}
                    <div>
                      <div
                        style={{
                          fontSize: dt.fontSizeCaption,
                          color: dt.textPlaceholder,
                          marginBottom: dt.spacing025
                        }}
                      >
                        已绑定分类 ({detailItem.associatedTargets?.length ?? 0})
                      </div>
                      {detailItem.associatedTargets?.length ? (
                        <div className={styles.flexRow}>
                          {detailItem.associatedTargets.map((t) => (
                            <Tag key={t.targetId} color='blue'>
                              {t.targetName}
                            </Tag>
                          ))}
                        </div>
                      ) : (
                        <div style={{ color: dt.textPlaceholder }}>暂无绑定</div>
                      )}
                    </div>

                    <Divider className={styles.margin8px0} />

                    {/* 操作按钮 */}
                    <div className={styles.flexRow2}>
                      <Button
                        type='primary'
                        onClick={() => {
                          handleEditChar(detailItem);
                          setDetailItem(null);
                        }}
                      >
                        编辑
                      </Button>
                      <Button
                        onClick={() => {
                          setSelectedRows([detailItem]);
                          setBatchBindOpen(true);
                          setDetailItem(null);
                        }}
                      >
                        绑定
                      </Button>
                    </div>
                  </div>
                )}
              </Drawer>

              {/* 批量绑定 Modal */}
              <BatchBindModal
                open={batchBindOpen}
                onClose={(refreshNeeded?: boolean) => {
                  setBatchBindOpen(false);
                  if (refreshNeeded) refetch();
                }}
                selectedCharacteristics={selectedRows.map((r) => ({
                  id: r.id,
                  code: r.code,
                  name: r.name,
                  defaultRole: r.defaultRole,
                  allowedRoles: r.allowedRoles
                }))}
              />
            </div>
    </div>
  );
}
