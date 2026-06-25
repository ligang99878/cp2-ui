'use client';

import {
  ArrowLeftOutlined, EditOutlined,
  PlusOutlined, DeleteOutlined, ImportOutlined
} from '@ant-design/icons';
import { ACTION_COL_DEFAULTS, InlineGroup, Space, Spin, Tag, AgGridCrudPage, confirmDeleteWithAck, designTokens, useSiteConfig, useTabStore, Modal } from '@pane/web-core';
import { OPERATION_META } from '@pane-mdg/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Typography, Button, Descriptions, Form, Input, InputNumber, Select, Switch, Tabs, App, Empty, Tooltip } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';

import { ROLE_LABELS, ROLE_OPTIONS, INPUT_MODE_CONFIG, DATA_TYPE_LABELS } from '../../constants/enum-display';
import { queryKeys } from '../../hooks/query-keys';
import NavigableLink from '../shared/NavigableLink';
import { useEntityActions } from '../shared/useEntityActions';

import styles from './OperationDetailPage.module.css';

const { Text } = Typography;

import type { OperationReference, NamedRef } from '@/types/mdm-relations';

/** Role group descriptions for low cognitive cost (理解成本低) */
const ROLE_DESCRIPTIONS: Record<string, string> = {
  FIXED: '该工序的固定参数，所有场景共享',
  VARIANT: '由实际生产条件决定的可变参数',
  DERIVED: '由公式自动计算，无需手动录入'
};

/** OperationCharacteristic record from the junction table */
interface OperationCharacteristicRecord {
  id: string;
  operationId: string;
  characteristicId: string;
  role: 'FIXED' | 'VARIANT' | 'DERIVED';
  value: string | null;
  inputMode: string | null;
  sortOrder: number;
  isActive: boolean;
  characteristic: {
    id: string;
    code: string;
    name: string;
    dataType: string;
    unit?: { id: string; code: string; name: string; symbol?: string | null } | null;
    options?: Array<{ id: string; valueCode: string; valueDisplay: string; sortOrder: number }>;
    allowedRoles?: string[];
    defaultRole?: string | null;
  };
}

// ── Styles ──────────────────────────────────────────────────────────────────

const headerStyle: React.CSSProperties = {
  padding: `${designTokens.spacing05}px ${designTokens.spacing06}px`,
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--spacing-04)',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--layer-01)',
  flexShrink: 0
};

const containerStyle: React.CSSProperties = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: 'var(--background)',
  borderRadius: 'var(--border-radius)',
  border: '1px solid var(--border-default, #e6eaf0)',
  boxShadow: 'var(--shadow-02, 0 2px 6px rgba(0, 49, 83, 0.04), 0 8px 24px rgba(15, 22, 30, 0.06))',
};

const tabBodyStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column'
};

// ── Component ───────────────────────────────────────────────────────────────

 
const OperationDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const operationId = id || '';
  const { apiClient } = useSiteConfig();
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const queryClient = useQueryClient();
  const { message, modal } = App.useApp();

  const [activeTab, setActiveTab] = useState('info');

  // ── Edit modal state ──
  const [editOpen, setEditOpen] = useState(false);
  const [editForm] = Form.useForm();

  // ── Publish actions ──
  const { modalElements
} = useEntityActions({
    apiEndpoint: '/api/operations',
    entityLabel: '工序',
    includeStandardActions: false
  });

  // ── Load operation detail ──
  const { data: operation, isLoading } = useQuery({
    queryKey: queryKeys.operation.detail(operationId),
    queryFn: async () => {
      const res = await apiClient.get(`${OPERATION_META.apiEndpoint}/${operationId}`);
      return res.data;
    },
    enabled: !!operationId
  });

  // ── Load references（引用查询） ──
  const { data: referencesData } = useQuery({
    queryKey: queryKeys.operation.references(operationId),
    queryFn: async () => {
      const res = await apiClient.get(`/api/operations/${operationId}/references`);
      return res.data as { references: Array<{ entity: string; field: string; count: number }> };
    },
    enabled: !!operationId
  });

  // ── Update operation mutation ──
  const updateMutation = useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const res = await apiClient.patch(`${OPERATION_META.apiEndpoint}/${operationId}`, values);
      return res.data;
    },
    onSuccess: () => {
      message.success('工序信息已更新');
      queryClient.invalidateQueries({ queryKey: queryKeys.operation.detail(operationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.operation.all });
      setEditOpen(false);
    },
    onError: () => {
      message.error('更新失败');
    }
  });

  // ── Handlers ──

  const handleBack = useCallback(() => {
    closeTab(`operation:detail:${operationId}`);
    openTab({
      key: 'operations',
      label: '工艺工序',
      componentKey: 'OperationsPage'
    });
  }, [closeTab, openTab, operationId]);

  const handleOpenEdit = useCallback(() => {
    if (operation) {
      editForm.setFieldsValue({
        name: operation.name,
        description: operation.description,
        workCenterId: operation.workCenterId,
        categoryId: operation.categoryId,
        standardLaborHours: operation.standardLaborHours,
        standardMachineHours: operation.standardMachineHours,
        costRatePerHour: operation.costRatePerHour,
        sortOrder: operation.sortOrder,
        isActive: operation.isActive
      });
      setEditOpen(true);
    }
  }, [operation, editForm]);

  const handleEditSubmit = useCallback(async () => {
    try {
      const values = await editForm.validateFields();
      updateMutation.mutate(values);
    } catch {
      // validation error
    }
  }, [editForm, updateMutation]);

  // ── Work centers for edit form ──
  const { data: workCenters } = useQuery({
    queryKey: queryKeys.workCenter.forSelect(),
    queryFn: async () => {
      const res = await apiClient.get('/api/work-centers', { params: { all: true } });
      return (res.data?.data ?? []) as NamedRef[];
    }
  });
  const workCenterOptions = useMemo(
    () => (workCenters ?? []).map((wc: NamedRef) => ({ label: wc.name, value: wc.id })),
    [workCenters],
  );

  // ── Operation types for edit form ──
  const { data: operationCategories } = useQuery({
    queryKey: queryKeys.operationType.forSelect(),
    queryFn: async () => {
      const res = await apiClient.get('/external/v1/categories/operations');
      return (res.data ?? []) as NamedRef[];
    }
  });
  const operationCategoryOptions = useMemo(
    () => (operationCategories ?? []).map((s: NamedRef) => ({ label: s.name, value: s.code })),
    [operationCategories],
  );

  // ── Operation Characteristics query (resolved from type hierarchy) ──
  const { data: opCharacteristicsRaw } = useQuery({
    queryKey: queryKeys.charBinding.byOperation(operationId),
    queryFn: async () => {
      const resp = await apiClient.get('/api/char-values', {
        params: { entityType: 'OPERATION', entityId: operationId },
      });
      const resolved = (resp.data?.data ?? resp.data) as Array<{
        assignmentId: string;
        characteristicId: string;
        characteristic: OperationCharacteristicRecord['characteristic'];
        role: string;
        value: string | null;
        inputMode: string | null;
        sortOrder: number;
      }>;
      return resolved.map((r) => ({
        id: r.assignmentId,
        operationId,
        characteristicId: r.characteristicId,
        role: r.role as OperationCharacteristicRecord['role'],
        value: r.value,
        inputMode: r.inputMode,
        sortOrder: r.sortOrder,
        isActive: true,
        characteristic: r.characteristic,
      })) as OperationCharacteristicRecord[];
    },
    enabled: !!operationId
  });

  const opCharacteristics = useMemo(() => {
    if (!Array.isArray(opCharacteristicsRaw) || opCharacteristicsRaw.length === 0) return [];
    return [...opCharacteristicsRaw].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [opCharacteristicsRaw]);

  // Fetch all characteristics for the "add attribute" selector
  const { data: allCharacteristics } = useQuery({
    queryKey: queryKeys.characteristic.listAll(),
    queryFn: async () => {
      const resp = await apiClient.get('/api/characteristics', { params: { all: true } });
      const list = resp.data?.data ?? [];
      return list as Array<{
        id: string; code: string; name: string; dataType: string;
        allowedRoles?: string[]; defaultRole?: string | null;
      }>;
    },
    enabled: !!operationId && !isLoading
  });

  // Already-bound characteristic IDs (to filter the selector)
  const boundCharIds = useMemo(
    () => new Set(opCharacteristics.map((oc) => oc.characteristicId)),
    [opCharacteristics],
  );

  // Available characteristics (not yet bound to this operation)
  const availableCharacteristics = useMemo(
    () => (allCharacteristics ?? []).filter((c) => !boundCharIds.has(c.id)),
    [allCharacteristics, boundCharIds],
  );

  // ── Binding CRUD mutations ──
  const [bindDrawer, setBindDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record?: OperationCharacteristicRecord;
  }>({ open: false, mode: 'create' });
  const [bindForm] = Form.useForm();
  
  const createBindingMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const resp = await apiClient.post('/api/char-bindings', data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性绑定成功');
      queryClient.invalidateQueries({ queryKey: queryKeys.charBinding.byOperation(operationId) });
      setBindDrawer({ open: false, mode: 'create' });
      bindForm.resetFields();
    },
    onError: () => message.error('属性绑定失败')
  });

  const updateBindingMutation = useMutation({
    mutationFn: async ({ id: bindId, data }: { id: string; data: Record<string, unknown> }) => {
      const resp = await apiClient.patch(`/api/char-bindings/${bindId}`, data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性更新成功');
      queryClient.invalidateQueries({ queryKey: queryKeys.charBinding.byOperation(operationId) });
      setBindDrawer({ open: false, mode: 'create' });
      bindForm.resetFields();
    },
    onError: () => message.error('属性更新失败')
  });

  const removeBindingMutation = useMutation({
    mutationFn: async (bindId: string) => {
      const resp = await apiClient.delete(`/api/char-bindings/${bindId}`);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性已移除');
      queryClient.invalidateQueries({ queryKey: queryKeys.charBinding.byOperation(operationId) });
    },
    onError: () => message.error('移除失败')
  });

  // ── Import from category ─────────────────────────────────────
  const importFromCategoryMutation = useMutation({
    mutationFn: async () => {
      const resp = await apiClient.post('/api/char-bindings/import-from-category', { instanceId: operationId, entityTypeCode: 'Operation' });
      return resp.data as { total: number; imported: number; skipped: number };
    },
    onSuccess: (data) => {
      if (data.imported > 0) {
        message.success(`成功导入 ${data.imported} 个扩展属性（跳过已存在 ${data.skipped} 个）`);
      } else {
        message.info(`分类下的 ${data.total} 个扩展属性均已绑定，无需导入`);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.charBinding.byOperation(operationId) });
    },
    onError: (err: unknown) => {
      const e = err as { message?: string; data?: { message?: string } };
      message.error(e?.data?.message || e?.message || '导入失败');
    },
  });

  const handleImportFromCategory = useCallback(() => {
    modal.confirm({
      title: '从分类导入属性',
      content: '将该工序所属分类（含上级分类）下的所有扩展属性批量导入为工序属性绑定。已存在的绑定将自动跳过。',
      okText: '确认导入',
      cancelText: '取消',
      onOk: () => importFromCategoryMutation.mutateAsync(),
    });
  }, [modal, importFromCategoryMutation]);

  // ── Binding form handlers ──
  const handleOpenCreateBinding = useCallback(() => {
    bindForm.resetFields();
    bindForm.setFieldsValue({ inputMode: 'REQUIRED', sortOrder: 0, isActive: true });
    setBindDrawer({ open: true, mode: 'create' });
  }, [bindForm]);

  const handleOpenEditBinding = useCallback((record: OperationCharacteristicRecord) => {
    bindForm.resetFields();
    bindForm.setFieldsValue({
      characteristicId: record.characteristicId,
      role: record.role,
      inputMode: record.inputMode || 'REQUIRED',
      value: record.value,
      sortOrder: record.sortOrder,
      isActive: record.isActive,
    });
    setBindDrawer({ open: true, mode: 'edit', record });
  }, [bindForm]);

  const handleBindFormSubmit = useCallback(async () => {
    try {
      const values = await bindForm.validateFields();
      if (bindDrawer.mode === 'create') {
        createBindingMutation.mutate({ ...values, instanceId: operationId, entityTypeCode: 'Operation' });
      } else if (bindDrawer.record) {
        const { characteristicId, ...updateValues } = values;
        void characteristicId;
        updateBindingMutation.mutate({ id: bindDrawer.record.id, data: updateValues });
      }
    } catch {
      // form validation error — antd handles display
    }
  }, [bindForm, bindDrawer, operationId, createBindingMutation, updateBindingMutation]);

  const handleRemoveBinding = useCallback((record: OperationCharacteristicRecord) => {
    const charName = record.characteristic?.name || record.characteristic?.code || record.id;
    confirmDeleteWithAck({
      modal,
      content: `确认移除属性绑定「${charName}」？此操作不可撤销。`,
      onOk: () => removeBindingMutation.mutate(record.id),
    });
  }, [removeBindingMutation, modal]);

  // ── Attributes AG Grid columns ──
  const attrColumnDefs = useMemo<ColDef<OperationCharacteristicRecord>[]>(() => [
    {
      headerName: '属性编码',
      width: 120,
      valueGetter: (p) => p.data?.characteristic?.code ?? '',
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        if (!params.data) return null;
        const char = params.data.characteristic;
        return (
          <NavigableLink tabKey="characteristics" tabLabel="属性定义" componentKey="CharacteristicsPage" stopPropagation>
            {char.code}
          </NavigableLink>
        );
      },
    },
    {
      headerName: '属性名称',
      field: 'characteristic' as keyof OperationCharacteristicRecord,
      flex: 1,
      minWidth: 140,
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        const oc = params.data;
        if (!oc) return null;
        return (
          <NavigableLink tabKey="characteristics" tabLabel="属性定义" componentKey="CharacteristicsPage" stopPropagation>
            {oc.characteristic.name}
          </NavigableLink>
        );
      }
    },
    {
      headerName: '数据类型',
      width: 90,
      valueGetter: (params) => params.data?.characteristic?.dataType,
      valueFormatter: (params) => DATA_TYPE_LABELS[params.value] || params.value || '-'
    },
    {
      headerName: '角色',
      field: 'role',
      width: 100,
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        const role = params.data?.role;
        if (!role) return null;
        const cfg = ROLE_LABELS[role] || { text: role, color: 'default' };
        return <Tag color={cfg.color} className={styles.margin0}>{cfg.text}</Tag>;
      }
    },
    {
      headerName: '录入方式',
      field: 'inputMode',
      width: 100,
      valueFormatter: (params) => {
        const cfg = INPUT_MODE_CONFIG[params.value as string];
        return cfg?.label || params.value || '-';
      }
    },
    {
      headerName: '当前值',
      field: 'value',
      width: 120,
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        const oc = params.data;
        if (!oc) return null;
        const char = oc.characteristic;
        if (char.dataType === 'enum' && char.options) {
          const match = char.options.find((o) => o.valueCode === oc.value);
          return <span>{match ? match.valueDisplay : (oc.value || '--')}</span>;
        }
        if (char.dataType === 'boolean') {
          return <Tag color={oc.value === 'true' ? 'green' : 'default'}>{oc.value === 'true' ? '是' : '否'}</Tag>;
        }
        return <span>{oc.value || '--'}</span>;
      }
    },
    {
      headerName: '启用',
      field: 'isActive',
      width: 70,
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        if (!params.data) return null;
        return params.data.isActive
          ? <Tag color="green" className={styles.margin0}>启用</Tag>
          : <Tag color="default" className={styles.margin0}>停用</Tag>;
      },
    },
    {
      headerName: '排序',
      field: 'sortOrder',
      width: 70
    },
    {
      ...ACTION_COL_DEFAULTS,
      width: 100,
      cellRenderer: (params: ICellRendererParams<OperationCharacteristicRecord>) => {
        const oc = params.data;
        if (!oc) return null;
        return (
          <Space size={4}>
            <Tooltip title="编辑">
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleOpenEditBinding(oc)} />
            </Tooltip>
            <Tooltip title="删除">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => handleRemoveBinding(oc)} />
            </Tooltip>
          </Space>
        );
      }
    },
  ], [handleOpenEditBinding, handleRemoveBinding]);

  const attrDefaultColDef = useMemo<ColDef>(() => ({ sortable: true, resizable: true }), []);

  // ── Loading / Error states ──
  if (!operationId) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">未指定工序 ID</Text>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.padded}>
        <Spin size="large" />
      </div>
    );
  }

  if (!operation) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">工序不存在或已被删除</Text>
        <br />
        <Button onClick={handleBack} className={styles.mtvar___spacing_05}>返回列表</Button>
      </div>
    );
  }


  // ── Tab items ──
  const tabItems = [
    {
      key: 'info',
      label: '基本信息',
      children: (
        <div className={styles.padded2}>
          <Descriptions
            bordered
            column={2}
            size="middle"
            className={styles.mbvar___spacing_06}
          >
            <Descriptions.Item label="工序编码">{operation.code}</Descriptions.Item>
            <Descriptions.Item label="工序名称">{operation.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="所属分类">
              {operation.categoryName ? (
                <NavigableLink
                  tabKey="operations"
                  tabLabel="工艺工序"
                  componentKey="OperationsPage"
                  params={{ id: operation.categoryId }}
                >
                  {operation.categoryName}
                </NavigableLink>
              ) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="工作中心">
              {operation.workCenterName ? (
                <NavigableLink
                  tabKey="work-centers"
                  tabLabel="工作中心"
                  componentKey="WorkCentersPage"
                >
                  {operation.workCenterName}
                </NavigableLink>
              ) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="启用状态">
              <Tag
                color={operation.isActive ? 'green' : 'default'}
                className={styles.roundedvar___border_radius}
              >
                {operation.isActive ? '启用' : '停用'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="标准人工时(min)">
              {operation.standardLaborHours ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label="标准机器时(min)">
              {operation.standardMachineHours ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label="成本率">
              {operation.costRatePerHour ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label="排序号">
              {operation.sortOrder ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label="发布状态">
            </Descriptions.Item>
            <Descriptions.Item label="描述" span={2}>
              {operation.description || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="修订号">
              {operation.revision ?? 1}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {operation.createdAt ? new Date(operation.createdAt).toLocaleString() : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="更新时间" span={2}>
              {operation.updatedAt ? new Date(operation.updatedAt).toLocaleString() : '-'}
            </Descriptions.Item>
          </Descriptions>
          <div className={styles.flexRow}>
            <Button icon={<EditOutlined />} onClick={handleOpenEdit}>
              编辑
            </Button>
          </div>

          {/* 反向引用（关系可见化） */}
          {referencesData?.references && referencesData.references.length > 0 && (
            <div className={styles.mtvar___spacing_06}>
              <Text strong className={styles.mbvar___spacing_03_M}>
                引用此工序的实体
              </Text>
              <div className={styles.flexCol}>
                {referencesData.references.map((ref) => {
                  const labelMap: Record<string, string> = {
                    BomLine: 'BOM 行项',
                    BomStep: 'BOM 工艺步骤'
                  };
                  const items = (ref as OperationReference).items as Array<{ id: string; code?: string; name?: string }> | undefined;
                  return (
                    <div
                      key={`${ref.entity}-${ref.field}`}
                      style={{
                        padding: '16px 24px',
                        borderRadius: 'var(--border-radius)',
                        border: `1px solid ${designTokens.borderSubtle}`
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: items?.length ? 6 : 0 }}>
                        <span>{labelMap[ref.entity] ?? ref.entity}</span>
                        <Tag className={styles.rounded}>{ref.count} 条</Tag>
                      </div>
                      {items && items.length > 0 && (
                        <div className={styles.flexRow2}>
                          {items.map((item) => (
                              <Tag key={item.id} className={styles.rounded}>
                                {item.code || item.name || item.id.slice(0, 8)}
                              </Tag>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )
    },
    {
      key: 'op-attrs',
      label: `工序属性 (${opCharacteristics.length})`,
      children: (
        <div className={styles.flexCol2}>
          {/* Toolbar */}
          <div className={styles.flexCenter}>
            <InlineGroup>
              <span className={styles.colored}>
                共 {opCharacteristics.length} 个属性
              </span>
            </InlineGroup>
            <InlineGroup>
              {operation?.categoryId && (
                <Button
                  icon={<ImportOutlined />}
                  onClick={handleImportFromCategory}
                  loading={importFromCategoryMutation.isPending}
                >
                  从分类导入
                </Button>
              )}
              <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateBinding}>
                关联属性
              </Button>
            </InlineGroup>
          </div>

          {/* Role descriptions for understanding (理解成本低) */}
          {opCharacteristics.length > 0 && (
            <div className={styles.flexRow3}>
              {(['FIXED', 'VARIANT', 'DERIVED'] as const).map((role) => {
                const count = opCharacteristics.filter((oc) => oc.role === role).length;
                if (count === 0) return null;
                const cfg = ROLE_LABELS[role];
                return (
                  <div key={role} className={styles.flexAlign}>
                    <Tag color={cfg!.color} className={styles.styled}>{cfg!.text} ({count})</Tag>
                    <span>{ROLE_DESCRIPTIONS[role]}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* AG Grid or empty state */}
          {opCharacteristics.length > 0 ? (
            <div className={styles.styled2}>
              <AgGridCrudPage<OperationCharacteristicRecord>
                rowData={opCharacteristics}
                columnDefs={attrColumnDefs}
                defaultColDef={attrDefaultColDef}
                rowHeight={designTokens.gridRowHeight}
                headerHeight={designTokens.gridHeaderHeight}
                getRowId={(params) => params.data.id}
                suppressCellFocus
                autoSizeStrategy={{ type: 'fitGridWidth' }}
                showToolbar={false}
                enableRowSelection={false}
              />
            </div>
          ) : (
            <div className={styles.padded3}>
              <Empty description={false} image={Empty.PRESENTED_IMAGE_SIMPLE} />
              <Typography.Text type="secondary">该工序尚未配置属性</Typography.Text>
            </div>
          )}
        </div>
      )
    },
  ];

  return (
  <>
    <div style={containerStyle}>
      {/* ── Header ── */}
      <div style={headerStyle}>
        <Button
          icon={<ArrowLeftOutlined />}
          type="text"
          onClick={handleBack}
          className={styles.shrink0}
        />
        <div className={styles.flexAlign2}>
          <Text
            strong
            className={styles.styled3}
          >
            {operation.code}{operation.name ? ` — ${operation.name}` : ''}
          </Text>
        </div>
      </div>
      <div style={tabBodyStyle}>
        <style>{`
          .op-detail-tabs .ant-tabs-content-holder { flex: 1 1 0%; min-height: 0; overflow: hidden; }
          .op-detail-tabs .ant-tabs-content { height: 100%; }
          .op-detail-tabs .ant-tabs-tabpane-active { height: 100%; }
        `}</style>
        <Tabs
          className={`${styles.flexCol3} op-detail-tabs`}
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}

          tabBarStyle={{ padding: `0 ${designTokens.spacing06}px`, marginBottom: 0, flexShrink: 0 }}
        />
      </div>

      {/* ── Edit Operation Modal ── */}
      <Modal
        title="编辑工序基本信息"
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        onOk={handleEditSubmit}
        confirmLoading={updateMutation.isPending}
        destroyOnHidden={false}
        forceRender
        width={336}
      >
        <Form form={editForm} layout="vertical" className={styles.mtvar___spacing_05}>
          <Form.Item label="工序编码">
            <Input value={operation?.code ?? ''} disabled />
          </Form.Item>
          <Form.Item
            name="name"
            label="工序名称"
            rules={[
              { required: true, message: '请输入工序名称' },
              { max: 60, message: '工序名称最多60个字符' },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="workCenterId" label="工作中心">
            <Select
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder="选择工作中心"
              options={workCenterOptions}
            />
          </Form.Item>
          <Form.Item name="categoryId" label="所属分类">
            <Select
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder="选择所属工序分类"
              options={operationCategoryOptions}
            />
          </Form.Item>
          <Form.Item
            name="standardLaborHours"
            label="标准人工时(min)"
            rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
          >
            <InputNumber placeholder="请输入" className={styles.w100} min={0} />
          </Form.Item>
          <Form.Item
            name="standardMachineHours"
            label="标准机器时(min)"
            rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
          >
            <InputNumber placeholder="请输入" className={styles.w100} min={0} />
          </Form.Item>
          <Form.Item
            name="costRatePerHour"
            label="成本率"
            rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
          >
            <InputNumber placeholder="请输入" className={styles.w100} min={0} />
          </Form.Item>
          <Form.Item
            name="sortOrder"
            label="排序号"
            rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
          >
            <InputNumber placeholder="请输入排序号" className={styles.w100} min={0} />
          </Form.Item>
          <Form.Item name="isActive" label="启用状态" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {modalElements}
    </div>

    {/* ── Attribute Binding Modal ── */}
    <Modal
      title={bindDrawer.mode === 'create' ? '添加工序属性' : '编辑工序属性绑定'}
      open={bindDrawer.open}
      onCancel={() => { setBindDrawer({ open: false, mode: 'create' }); bindForm.resetFields(); }}
      width={384}
      centered
      destroyOnHidden={false}
      forceRender
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      footer={
        <div className={styles.flexJustify}>
          <Button onClick={() => { setBindDrawer({ open: false, mode: 'create' }); bindForm.resetFields(); }}>取消</Button>
          <Button
            type="primary"
            loading={createBindingMutation.isPending || updateBindingMutation.isPending}
            onClick={handleBindFormSubmit}
          >
            {bindDrawer.mode === 'create' ? '绑定' : '保存'}
          </Button>
        </div>
      }
    >
      <Form form={bindForm} layout="vertical">
        <div className={styles.gridContainer}>
          {bindDrawer.mode === 'create' ? (
            <Form.Item name="characteristicId" label="选择属性" rules={[{ required: true, message: '请选择要绑定的属性' }]} className={styles.gridColumn}>
              <Select
                placeholder="搜索并选择属性"
                showSearch={{ optionFilterProp: 'label' }}
                options={availableCharacteristics.map((c) => ({
                  label: `${c.name} (${c.code})`,
                  value: c.id
                }))}
                onChange={(charId: string) => {
                  const char = (allCharacteristics ?? []).find((c) => c.id === charId);
                  if (char?.defaultRole) {
                    bindForm.setFieldsValue({ role: char.defaultRole });
                  } else {
                    bindForm.setFieldsValue({ role: undefined });
                  }
                }}
              />
            </Form.Item>
          ) : (
            <Form.Item label="属性" className={styles.gridColumn}>
              <span className={styles.textvar___font_size_body}>
                {bindDrawer.record?.characteristic?.name || '-'}
              </span>
            </Form.Item>
          )}

          {/* Role select — filtered by allowedRoles of the selected characteristic */}
          <Form.Item noStyle shouldUpdate={(prev, cur) => prev.characteristicId !== cur.characteristicId}>
            {({ getFieldValue }) => {
              const charId = getFieldValue('characteristicId') ?? bindDrawer.record?.characteristicId;
              const char = bindDrawer.mode === 'edit'
                ? bindDrawer.record?.characteristic
                : (allCharacteristics ?? []).find((c) => c.id === charId);
              const allowed = char?.allowedRoles ?? ['FIXED', 'VARIANT', 'DERIVED'];
              const filteredOpts = ROLE_OPTIONS.filter((r) => allowed.includes(r.value));
              return (
                <Form.Item name="role" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
                  <Select options={filteredOpts.map((r) => ({ label: r.label, value: r.value }))} />
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item name="inputMode" label="录入方式" rules={[{ required: true, message: '请选择录入方式' }]}>
            <Select
              options={Object.entries(INPUT_MODE_CONFIG).map(([key, cfg]) => ({
                label: cfg.label,
                value: key
              }))}
            />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序号" rules={[{ required: true }]}>
            <InputNumber min={0} className={styles.w100} />
          </Form.Item>
          <Form.Item name="isActive" label="启用状态" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="value" label="默认值" className={styles.gridColumn}>
            <Input placeholder="可选" />
          </Form.Item>

          <Form.Item name="visibilityRule" label="可见性规则（JSON）" className={styles.gridColumn}>
            <Input.TextArea rows={2} placeholder="留空表示始终可见" className={styles.fontFamily} />
          </Form.Item>

          {/* Derived formula — only show when role is DERIVED */}
          <Form.Item noStyle shouldUpdate={(prev, cur) => prev.role !== cur.role}>
            {({ getFieldValue }) => {
              if (getFieldValue('role') !== 'DERIVED') return null;
              return (
                <>
                  <Form.Item name="derivedFormula" label="公式表达式" className={styles.gridColumn}>
                    <Input placeholder="如: width * height / 1000000" className={styles.fontFamily} />
                  </Form.Item>
                  <Form.Item name="formulaDescription" label="公式说明">
                    <Input placeholder="如: 面积计算" />
                  </Form.Item>
                  <Form.Item name="dependsOnCodes" label="依赖属性编码（逗号分隔）">
                    <Input placeholder="如: width,height" className={styles.fontFamily} />
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>
        </div>
      </Form>
    </Modal>
  </>
  );
};

export default OperationDetailPage;
