'use client';

import {
  ArrowLeftOutlined,
  EditOutlined,
  PlusOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import { extractDependencies } from '@pane/shared';
import { ACTION_COL_DEFAULTS, InlineGroup, PageTabs, Space, Spin, Tag, AgGridCrudPage, confirmDeleteWithAck, designTokens, useSiteConfig, useTabStore, Modal } from '@pane/web-core';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Typography, Button, Descriptions, Input, InputNumber, Select, App, Empty, Form, Tooltip, Switch } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';

import {
  ROLE_LABELS,
  ROLE_OPTIONS,
  INPUT_MODE_CONFIG,
  DATA_TYPE_LABELS
} from '../../constants/enum-display';
import FormulaBuilder from '../shared/FormulaBuilder';
import type { FormulaCharacteristic, BomSegmentRef } from '../shared/FormulaBuilder';
import NavigableLink from '../shared/NavigableLink';
import { ActiveStatusTag, useEntityActions } from '../shared/useEntityActions';

import styles from './ItemDetailPage.module.css';


const { Text } = Typography;

import type { ItemDetailResponse, NamedRef, UnitRef, BomSummary } from '@/types/mdm-relations';

/** Role group descriptions for low cognitive cost (理解成本低) */
const ROLE_DESCRIPTIONS: Record<string, string> = {
  FIXED: '该物料的固定参数，所有规格共享',
  VARIANT: '下单时由客户选择的可变参数',
  DERIVED: '由公式自动计算，无需手动录入'
};

/** BOM type labels (理解成本低) */
const BOM_TYPE_MAP: Record<string, string> = {
  STANDARD: '标准BOM',
  CONFIGURABLE: '可配置BOM'
};

/** ItemCharacteristic record from the junction table */
interface ItemCharacteristicRecord {
  id: string;
  itemId: string;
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

const headerStyle: React.CSSProperties = {
  padding: '16px 24px',
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--spacing-04)',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--layer-01)',
  flexShrink: 0
};

const summaryStyle: React.CSSProperties = {
  padding: '16px 24px',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--background)',
  flexShrink: 0
};

const tabBodyStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column'
};

// ── Component ───────────────────────────────────────────────────────────────

 
const ItemDetailPage: React.FC<{ id?: string }> = ({ id }) => {
  const itemId = id || '';
  const { apiClient } = useSiteConfig();
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const queryClient = useQueryClient();
  const { message, modal } = App.useApp();

  // ── Publish actions ────────────────────────────────────────────
  const {
    modalElements: publishModals
  } = useEntityActions({
    apiEndpoint: '/api/items',
    entityLabel: '物料',
    includeStandardActions: false
  });

  // ── Load item detail ─────────────────────────────────────────
  const { data: detail, isLoading } = useQuery({
    queryKey: ['items', itemId, 'detail'],
    queryFn: async () => {
      const resp = await apiClient.get(`/api/items/${itemId}/detail`);
      return resp.data as ItemDetailResponse;
    },
    enabled: !!itemId
  });

  // ── Load related BOMs ────────────────────────────────────────
  const { data: relatedBoms, isLoading: bomsLoading } = useQuery({
    queryKey: ['items', itemId, 'related-boms'],
    queryFn: async () => {
      const resp = await apiClient.get(`/api/items/${itemId}/related-boms`);
      return (resp.data?.data ?? []) as BomSummary[];
    },
    enabled: !!itemId
  });

  // ── ItemCharacteristic records from detail response ─────────
  const itemCharacteristics = useMemo(() => {
    const ics = detail?.itemCharacteristics as ItemCharacteristicRecord[] | undefined;
    if (!Array.isArray(ics) || ics.length === 0) return [];
    return [...ics].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [detail]);

  // ── Handlers ─────────────────────────────────────────────────

  const handleBack = useCallback(() => {
    closeTab(`item:detail:${itemId}`);
    openTab({ key: 'items', label: '物料定义', componentKey: 'ItemsPage' });
  }, [closeTab, openTab, itemId]);

  // ── Characteristic binding CRUD ────────────────────────────────
  const [bindDrawer, setBindDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record?: ItemCharacteristicRecord;
  }>({ open: false, mode: 'create' });
  const [bindForm] = Form.useForm();
  
  // Fetch all characteristics for the "add attribute" selector
  const { data: allCharacteristics } = useQuery({
    queryKey: ['characteristics', '__all__'],
    queryFn: async () => {
      const resp = await apiClient.get('/api/characteristics', { params: { all: true } });
      const list = resp.data?.data ?? [];
      return list as Array<{
        id: string; code: string; name: string; dataType: string;
        allowedRoles?: string[]; defaultRole?: string | null;
      }>;
    },
    enabled: !!itemId && !isLoading
  });

  // Already-bound characteristic IDs (to filter the selector)
  const boundCharIds = useMemo(
    () => new Set(itemCharacteristics.map((ic) => ic.characteristicId)),
    [itemCharacteristics],
  );

  // Available characteristics (not yet bound to this item)
  const availableCharacteristics = useMemo(
    () => (allCharacteristics ?? []).filter((c) => !boundCharIds.has(c.id)),
    [allCharacteristics, boundCharIds],
  );

  // FormulaBuilder: 可引用的特征列表（排除正在编辑的自身）
  const formulaCharacteristics = useMemo<FormulaCharacteristic[]>(
    () => itemCharacteristics
      .filter((ic) => ic.role !== 'DERIVED')
      .map((ic) => ({ code: ic.characteristic.code, name: ic.characteristic.name, role: ic.role })),
    [itemCharacteristics],
  );

  // FormulaBuilder: 可引用的 BOM 物料段位
  const bomSegments = useMemo<BomSegmentRef[]>(() => {
    if (!relatedBoms || relatedBoms.length === 0) return [];
    const seen = new Set<string>();
    const refs: BomSegmentRef[] = [];
    for (const bom of relatedBoms) {
      const lines = (bom as BomSummary).lines as Array<{ lineNumber: number; segment: string }> | undefined;
      if (!lines) continue;
      for (const line of lines) {
        if (line.segment && !seen.has(line.segment)) {
          seen.add(line.segment);
          refs.push({ segment: line.segment, label: `${line.segment}物料` });
        }
      }
    }
    return refs;
  }, [relatedBoms]);

  const createBindingMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const resp = await apiClient.post('/api/char-bindings', data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性绑定成功');
      queryClient.invalidateQueries({ queryKey: ['items', itemId, 'detail'] });
      setBindDrawer({ open: false, mode: 'create' });
    },
    onError: (err: unknown) => {
      const e = err as { message?: string; data?: { message?: string } };
      message.error(e?.data?.message || e?.message || '属性绑定失败');
    },
  });

  const updateBindingMutation = useMutation({
    mutationFn: async ({ id: bindId, data }: { id: string; data: Record<string, unknown> }) => {
      const resp = await apiClient.patch(`/api/char-bindings/${bindId}`, data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性更新成功');
      queryClient.invalidateQueries({ queryKey: ['items', itemId, 'detail'] });
      setBindDrawer({ open: false, mode: 'create' });
    },
    onError: (err: unknown) => {
      const e = err as { message?: string; data?: { message?: string } };
      message.error(e?.data?.message || e?.message || '属性更新失败');
    },
  });

  const removeBindingMutation = useMutation({
    mutationFn: async (bindId: string) => {
      const resp = await apiClient.delete(`/api/char-bindings/${bindId}`);
      return resp.data;
    },
    onSuccess: () => {
      message.success('属性已移除');
      queryClient.invalidateQueries({ queryKey: ['items', itemId, 'detail'] });
    },
    onError: () => message.error('移除失败')
  });

  // ── Binding form handlers ─────────────────────────────────────
  const handleOpenCreateBinding = useCallback(() => {
    bindForm.resetFields();
    bindForm.setFieldsValue({ inputMode: 'REQUIRED', sortOrder: 0, isActive: true });
    setBindDrawer({ open: true, mode: 'create' });
  }, [bindForm]);

  const handleOpenEditBinding = useCallback((record: ItemCharacteristicRecord) => {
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
      // 自动从公式提取依赖编码
      if (values.role === 'DERIVED' && values.derivedFormula) {
        values.dependsOnCodes = extractDependencies(values.derivedFormula);
      }
      if (bindDrawer.mode === 'create') {
        createBindingMutation.mutate({ ...values, instanceId: itemId, entityTypeCode: 'Item' });
      } else if (bindDrawer.record) {
        const { characteristicId, ...updateValues } = values;
        void characteristicId;
        updateBindingMutation.mutate({ id: bindDrawer.record.id, data: updateValues });
      }
    } catch {
      // form validation error — antd handles display
    }
  }, [bindForm, bindDrawer, itemId, createBindingMutation, updateBindingMutation]);

  const handleRemoveBinding = useCallback((record: ItemCharacteristicRecord) => {
    const charName = record.characteristic?.name || record.characteristic?.code || record.id;
    confirmDeleteWithAck({
      modal,
      content: `确认移除属性绑定「${charName}」？此操作不可撤销。`,
      onOk: () => removeBindingMutation.mutate(record.id),
    });
  }, [removeBindingMutation, modal]);

  // ── Attributes AG Grid columns ────────────────────────────────
  const attrColumnDefs = useMemo<ColDef<ItemCharacteristicRecord>[]>(() => [
    {
      headerName: '属性编码',
      width: 120,
      valueGetter: (p) => p.data?.characteristic?.code ?? '',
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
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
      field: 'characteristic' as keyof ItemCharacteristicRecord,
      flex: 1,
      minWidth: 140,
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
        const ic = params.data;
        if (!ic) return null;
        const char = ic.characteristic;
        return (
          <NavigableLink
            tabKey="characteristics"
            tabLabel="属性定义"
            componentKey="CharacteristicsPage"
            stopPropagation
          >
            {char.name}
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
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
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
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
        const ic = params.data;
        if (!ic) return null;
        const char = ic.characteristic;
        if (char.dataType === 'enum' && char.options) {
          const match = char.options.find((o) => o.valueCode === ic.value);
          return <span>{match ? match.valueDisplay : (ic.value || '--')}</span>;
        }
        if (char.dataType === 'boolean') {
          return <Tag color={ic.value === 'true' ? 'green' : 'default'}>{ic.value === 'true' ? '是' : '否'}</Tag>;
        }
        return <span>{ic.value || '--'}</span>;
      }
    },
    {
      headerName: '启用',
      field: 'isActive',
      width: 70,
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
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
      cellRenderer: (params: ICellRendererParams<ItemCharacteristicRecord>) => {
        const ic = params.data;
        if (!ic) return null;
        return (
          <Space size={4}>
            <Tooltip title="编辑">
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleOpenEditBinding(ic)} />
            </Tooltip>
            <Tooltip title="删除">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => handleRemoveBinding(ic)} />
            </Tooltip>
          </Space>
        );
      }
    },
  ], [handleOpenEditBinding, handleRemoveBinding]);

  const attrDefaultColDef = useMemo<ColDef>(() => ({ sortable: true, resizable: true }), []);

  // ── BOM AG Grid columns ──────────────────────────────────────
  const bomColumnDefs = useMemo<ColDef[]>(() => [
    {
      field: 'code',
      headerName: 'BOM编码',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => {
        const bom = params.data;
        if (!bom?.code) return '--';
        return bom.code;
      }
    },
    { field: 'name', headerName: 'BOM名称', flex: 1, minWidth: 140 },
    {
      field: 'bomType',
      headerName: 'BOM类型',
      width: 120,
      valueFormatter: (params) => BOM_TYPE_MAP[params.value] || params.value || '--'
    },
    {
      headerName: '版本数',
      width: 90,
      valueGetter: (params) => Array.isArray(params.data?.versions) ? params.data.versions.length : '--'
    },
    {
      field: 'createdAt',
      headerName: '创建时间',
      width: 160,
      valueFormatter: (params) => params.value ? new Date(params.value).toLocaleString('zh-CN') : '--'
    },
  ], []);

  // ── Loading / empty states ───────────────────────────────────
  if (!itemId) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">未指定物料 ID</Text>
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

  if (!detail) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">物料不存在或已被删除</Text>
        <br />
        <Button onClick={handleBack} className={styles.mtvar___spacing_05}>返回物料列表</Button>
      </div>
    );
  }

  // ── Tab 1: Basic Info ────────────────────────────────────────
  const basicInfoTab = (
    <div className={styles.padded2}>
      <Descriptions
        size="small"
        column={2}
        styles={{
          label: { fontSize: 'var(--grid-font-size)', color: 'var(--text-helper)', fontWeight: 500 },
          content: { fontSize: 'var(--grid-font-size)' },
        }}
      >
        <Descriptions.Item label="物料编码">{(detail.code as string) || '--'}</Descriptions.Item>
        <Descriptions.Item label="通俗名">{(detail.commonName as string) || '--'}</Descriptions.Item>
        <Descriptions.Item label="物料分类">
          {(detail.category as NamedRef | null)?.name ? (
            <NavigableLink tabKey="items" tabLabel="物料定义" componentKey="ItemsPage">
              {(detail.category as NamedRef).name as React.ReactNode}
            </NavigableLink>
          ) : '--'}
        </Descriptions.Item>
        <Descriptions.Item label="基准计量单位">
          {(detail.baseUnit as UnitRef | null)?.name ? (
            <NavigableLink tabKey="units-of-measure" tabLabel="计量单位" componentKey="UnitsOfMeasurePage">
              {((detail.baseUnit as UnitRef).symbol || (detail.baseUnit as UnitRef).name) as React.ReactNode}
            </NavigableLink>
          ) : '--'}
        </Descriptions.Item>
        <Descriptions.Item label="规格型号">{(detail.specification as string) || '--'}</Descriptions.Item>
        <Descriptions.Item label="是否启用">
          <Tag color={detail.isActive ? 'green' : 'default'}>{detail.isActive ? '已启用' : '已禁用'}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="描述" span={2}>{(detail.description as string) || '--'}</Descriptions.Item>
      </Descriptions>
    </div>
  );

  // ── Tab 2: Item Characteristics (AG Grid + CRUD) ─────────────
  const itemAttrsTab = (
    <div className={styles.flexCol}>
      {/* Toolbar */}
      <div className={styles.flexCenter}>
        <InlineGroup>
          <span className={styles.colored}>
            共 {itemCharacteristics.length} 个属性
          </span>
        </InlineGroup>
        <InlineGroup>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateBinding}>
            关联属性
          </Button>
        </InlineGroup>
      </div>

      {/* Role descriptions for understanding (理解成本低) */}
      {itemCharacteristics.length > 0 && (
        <div className={styles.flexRow}>
          {(['FIXED', 'VARIANT', 'DERIVED'] as const).map((role) => {
            const count = itemCharacteristics.filter((ic) => ic.role === role).length;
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
      {itemCharacteristics.length > 0 ? (
        <div className={styles.styled2}>
          <AgGridCrudPage<ItemCharacteristicRecord>
            rowData={itemCharacteristics}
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
          <Typography.Text type="secondary">该物料尚未配置属性</Typography.Text>
        </div>
      )}
    </div>
  );

  // ── Tab 3: Related BOMs (AG Grid) ──────────────────────────────
  const relatedBomsTab = (
    <div className={styles.flexCol}>
      {bomsLoading ? (
        <div className={styles.padded3}><Spin /></div>
      ) : !relatedBoms || relatedBoms.length === 0 ? (
        <Empty description="暂无关联BOM" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <div className={styles.styled2}>
          <AgGridCrudPage
            rowData={relatedBoms}
            columnDefs={bomColumnDefs}
            defaultColDef={{ sortable: true, resizable: true }}
            rowHeight={designTokens.gridRowHeight}
            headerHeight={designTokens.gridHeaderHeight}
            getRowId={(params) => params.data.id}
            suppressCellFocus
            autoSizeStrategy={{ type: 'fitGridWidth' }}
            showToolbar={false}
            enableRowSelection={false}
          />
        </div>
      )}
    </div>
  );

  // ── Render ───────────────────────────────────────────────────
  return (
  <>
    <div style={containerStyle}>
      {/* ── Header ──────────────────────────────────────────────── */}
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
            {detail.code as React.ReactNode}{detail.commonName ? ` — ${detail.commonName}` : ''}
          </Text>
          {!detail.isActive && (
            <Tag color="default" className={styles.roundedvar___border_radius}>已禁用</Tag>
          )}
          <ActiveStatusTag isActive={!!detail.isActive} />
        </div>
        <div className={styles.flexRow2}>
        </div>
      </div>

      {/* ── Summary bar ─────────────────────────────────────────── */}
      <div style={summaryStyle}>
        <Descriptions size="small" column={5}>
          <Descriptions.Item label="物料编码">{(detail.code as string) || '--'}</Descriptions.Item>
          <Descriptions.Item label="物料分类">
            {(detail.category as NamedRef | null)?.name ? (
              <NavigableLink tabKey="items" tabLabel="物料定义" componentKey="ItemsPage">
                {(detail.category as NamedRef).name as React.ReactNode}
              </NavigableLink>
            ) : '--'}
          </Descriptions.Item>
          <Descriptions.Item label="基准单位">
            {(detail.baseUnit as UnitRef | null)?.name ? (
              <NavigableLink tabKey="units-of-measure" tabLabel="计量单位" componentKey="UnitsOfMeasurePage">
                {((detail.baseUnit as UnitRef).symbol || (detail.baseUnit as UnitRef).name) as React.ReactNode}
              </NavigableLink>
            ) : '--'}
          </Descriptions.Item>
          <Descriptions.Item label="规格型号">{(detail.specification as string) || '--'}</Descriptions.Item>
          <Descriptions.Item label="创建时间">
            {detail.createdAt ? new Date(detail.createdAt as string).toLocaleString('zh-CN') : '--'}
          </Descriptions.Item>
        </Descriptions>
      </div>

      {/* ── Tab body ────────────────────────────────────────────── */}
      <div style={tabBodyStyle}>
        <div className={styles.flexCol2}>
          <PageTabs
            defaultActiveKey="basic-info"
            items={[
              {
                key: 'basic-info',
                label: '基本信息',
                children: basicInfoTab
              },
              {
                key: 'item-attrs',
                label: `物料属性 (${itemCharacteristics.length})`,
                children: itemAttrsTab
              },
              {
                key: 'related-boms',
                label: '关联BOM',
                children: relatedBomsTab
              },
            ]}
          />
        </div>
      </div>
    </div>

    {/* ── Attribute Binding Modal ── */}
    <Modal
      title={bindDrawer.mode === 'create' ? '添加属性' : '编辑属性绑定'}
      open={bindDrawer.open}
      onCancel={() => setBindDrawer({ open: false, mode: 'create' })}
      width={384}
      centered
      destroyOnHidden={false}
      forceRender
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      footer={
        <div className={styles.flexJustify}>
          <Button onClick={() => setBindDrawer({ open: false, mode: 'create' })}>取消</Button>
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
      <Form form={bindForm} preserve={false} layout="vertical">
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
                    <FormulaBuilder
                      characteristics={formulaCharacteristics}
                      bomSegments={bomSegments}
                      placeholder="点击上方按钮插入变量，或直接输入公式"
                    />
                  </Form.Item>
                  <Form.Item name="formulaDescription" label="公式说明">
                    <Input placeholder="如: 面积计算" />
                  </Form.Item>
                  <Form.Item noStyle shouldUpdate={(prev, cur) => prev.derivedFormula !== cur.derivedFormula}>
                    {({ getFieldValue: gfv }) => {
                      const formula: string = gfv('derivedFormula') ?? '';
                      const deps = formula ? extractDependencies(formula) : [];
                      const nameMap = new Map(formulaCharacteristics.map((c) => [c.code, c.name]));
                      return (
                        <Form.Item label="依赖属性">
                          {deps.length > 0 ? (
                            <div className={styles.flexRow3}>
                              {deps.map((code) => (
                                <Tag key={code} color="blue">{nameMap.get(code) ?? code}</Tag>
                              ))}
                            </div>
                          ) : (
                            <span className={styles.colored2}>无依赖（请在公式中引用扩展属性变量）</span>
                          )}
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>
        </div>
      </Form>
    </Modal>

    {publishModals}
  </>
  );
};

export default ItemDetailPage;
