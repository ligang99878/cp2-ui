import { EditOutlined, PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { ACTION_COL_DEFAULTS, InlineGroup, Space, Tag, AgGridCrudPage, confirmDeleteWithAck, designTokens, Modal } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Typography, Button, Form, Input, InputNumber, Select, Switch, App, Empty, Tooltip } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';


import {
  ROLE_LABELS,
  ROLE_OPTIONS,
  INPUT_MODE_CONFIG,
  DATA_TYPE_LABELS,
} from '../../constants/enum-display';
import NavigableLink from '../shared/NavigableLink';

import styles from './EntityCharacteristicsPanel.module.css';

import { useCharBindingsQuery, useAllCharacteristicsQuery, useCreateCharBindingMutation, useUpdateCharBindingMutation, useRemoveCharBindingMutation } from '@/hooks/useSharedQueries';

/* ── Types ─────────────────────────────────────────────────────────────── */

interface Props {
  entityType: string;  // 'EQUIPMENT' | 'WORK_CENTER' | 'BOM_LINE' | 'BOM_STEP' | 'ITEM' | 'OPERATION'
  entityId: string;    // ULID of the entity
}

/** EntityCharacteristic record from the generic junction table */
interface EntityCharacteristicRecord {
  id: string;
  entityType: string;
  entityId: string;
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

/** Role group descriptions for low cognitive cost */
const ROLE_DESCRIPTIONS: Record<string, string> = {
  FIXED: '该实体的固定参数，所有场景共享',
  VARIANT: '由实际条件决定的可变参数',
  DERIVED: '由公式自动计算，无需手动录入',
};

/** Map legacy SCREAMING_SNAKE entityType to PascalCase entityTypeCode */
const ENTITY_TYPE_CODE_MAP: Record<string, string> = {
  ITEM: 'Item',
  OPERATION: 'Operation',
  BOM_LINE: 'BomLine',
  BOM_STEP: 'BomStep',
  WORK_CENTER: 'WorkCenter',
  EQUIPMENT: 'Equipment',
};

/* ── Component ─────────────────────────────────────────────────────────── */

 
const EntityCharacteristicsPanel: React.FC<Props> = ({ entityType, entityId }) => {
  const { message, modal } = App.useApp();

  const queryKey = ['entityCharacteristics', entityId];

  // ── Fetch bound characteristics for this entity ──
  const { data: characteristics = [] } = useCharBindingsQuery(entityId);

  const sortedCharacteristics = useMemo(() => {
    if (!Array.isArray(characteristics) || characteristics.length === 0) return [];
    return [...characteristics].sort(
      (a: EntityCharacteristicRecord, b: EntityCharacteristicRecord) => a.sortOrder - b.sortOrder,
    );
  }, [characteristics]);

  // ── Fetch all characteristics for the "add" selector ──
  const { data: allCharacteristics = [] } = useAllCharacteristicsQuery(!!entityId);

  // Already-bound characteristic IDs (to filter the selector)
  const boundCharIds = useMemo(
    () => new Set(sortedCharacteristics.map((ec: EntityCharacteristicRecord) => ec.characteristicId)),
    [sortedCharacteristics],
  );

  // Available characteristics (not yet bound to this entity)
  const availableCharacteristics = useMemo(
    () => (allCharacteristics ?? []).filter((c: { id: string }) => !boundCharIds.has(c.id)),
    [allCharacteristics, boundCharIds],
  );

  // ── Binding CRUD state ──
  const [bindDrawer, setBindDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record?: EntityCharacteristicRecord;
  }>({ open: false, mode: 'create' });
  const [bindForm] = Form.useForm();

  // ── Mutations ──
  const createBindingMutation = useCreateCharBindingMutation(queryKey);
  const updateBindingMutation = useUpdateCharBindingMutation(queryKey);
  const removeBindingMutation = useRemoveCharBindingMutation(queryKey);

  // ── Form handlers ──
  const handleOpenCreateBinding = useCallback(() => {
    bindForm.resetFields();
    bindForm.setFieldsValue({ inputMode: 'REQUIRED', sortOrder: 0, isActive: true });
    setBindDrawer({ open: true, mode: 'create' });
  }, [bindForm]);

  const handleOpenEditBinding = useCallback((record: EntityCharacteristicRecord) => {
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
        createBindingMutation.mutate(
          { ...values, instanceId: entityId, entityTypeCode: ENTITY_TYPE_CODE_MAP[entityType] || entityType },
          {
            onSuccess: () => {
              message.success('属性绑定成功');
              setBindDrawer({ open: false, mode: 'create' });
              bindForm.resetFields();
            },
            onError: (err: unknown) => {
              const e = err as { message?: string; data?: { message?: string } };
              message.error(e?.data?.message || e?.message || '属性绑定失败');
            },
          },
        );
      } else if (bindDrawer.record) {
        const { characteristicId: cid, ...updateValues } = values;
        void cid;
        updateBindingMutation.mutate(
          { id: bindDrawer.record.id, data: updateValues },
          {
            onSuccess: () => {
              message.success('属性更新成功');
              setBindDrawer({ open: false, mode: 'create' });
              bindForm.resetFields();
            },
            onError: (err: unknown) => {
              const e = err as { message?: string; data?: { message?: string } };
              message.error(e?.data?.message || e?.message || '属性更新失败');
            },
          },
        );
      }
    } catch {
      // form validation error -- antd handles display
    }
  }, [bindForm, bindDrawer, entityType, entityId, createBindingMutation, updateBindingMutation, message]);

  const handleRemoveBinding = useCallback((record: EntityCharacteristicRecord) => {
    const charName = record.characteristic?.name || record.characteristic?.code || record.id;
    confirmDeleteWithAck({
      modal,
      content: `确认移除属性绑定「${charName}」？此操作不可撤销。`,
      onOk: () => removeBindingMutation.mutate(record.id, {
        onSuccess: () => { message.success('属性已移除'); },
        onError: () => { message.error('移除失败'); },
      }),
    });
  }, [modal, removeBindingMutation, message]);

  // ── AG Grid columns ──
  const columnDefs = useMemo<ColDef<EntityCharacteristicRecord>[]>(() => [
    {
      headerName: '属性编码',
      width: 120,
      valueGetter: (p) => p.data?.characteristic?.code ?? '',
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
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
      field: 'characteristic' as keyof EntityCharacteristicRecord,
      flex: 1,
      minWidth: 140,
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
        const ec = params.data;
        if (!ec) return null;
        return (
          <NavigableLink tabKey="characteristics" tabLabel="属性定义" componentKey="CharacteristicsPage" stopPropagation>
            {ec.characteristic.name}
          </NavigableLink>
        );
      },
    },
    {
      headerName: '数据类型',
      width: 90,
      valueGetter: (params) => params.data?.characteristic?.dataType,
      valueFormatter: (params) => DATA_TYPE_LABELS[params.value] || params.value || '-',
    },
    {
      headerName: '角色',
      field: 'role',
      width: 100,
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
        const role = params.data?.role;
        if (!role) return null;
        const cfg = ROLE_LABELS[role] || { text: role, color: 'default' };
        return <Tag color={cfg.color} className={styles.margin0}>{cfg.text}</Tag>;
      },
    },
    {
      headerName: '录入方式',
      field: 'inputMode',
      width: 100,
      valueFormatter: (params) => {
        const cfg = INPUT_MODE_CONFIG[params.value as string];
        return cfg?.label || params.value || '-';
      },
    },
    {
      headerName: '当前值',
      field: 'value',
      width: 120,
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
        const ec = params.data;
        if (!ec) return null;
        const char = ec.characteristic;
        if (char.dataType === 'enum' && char.options) {
          const match = char.options.find((o) => o.valueCode === ec.value);
          return <span>{match ? match.valueDisplay : (ec.value || '--')}</span>;
        }
        if (char.dataType === 'boolean') {
          return <Tag color={ec.value === 'true' ? 'green' : 'default'}>{ec.value === 'true' ? '是' : '否'}</Tag>;
        }
        return <span>{ec.value || '--'}</span>;
      },
    },
    {
      headerName: '启用',
      field: 'isActive',
      width: 70,
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
        if (!params.data) return null;
        return params.data.isActive
          ? <Tag color="green" className={styles.margin0}>启用</Tag>
          : <Tag color="default" className={styles.margin0}>停用</Tag>;
      },
    },
    {
      headerName: '排序',
      field: 'sortOrder',
      width: 70,
    },
    {
      ...ACTION_COL_DEFAULTS,
      width: 100,
      cellRenderer: (params: ICellRendererParams<EntityCharacteristicRecord>) => {
        const ec = params.data;
        if (!ec) return null;
        return (
          <Space size={4}>
            <Tooltip title="编辑">
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleOpenEditBinding(ec)} />
            </Tooltip>
            <Tooltip title="删除">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => handleRemoveBinding(ec)} />
            </Tooltip>
          </Space>
        );
      },
    },
  ], [handleOpenEditBinding, handleRemoveBinding]);

  const defaultColDef = useMemo<ColDef>(() => ({ sortable: true, resizable: true }), []);

  // ── Render ──
  return (
    <>
      <div className={styles.flexCol}>
        {/* Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: designTokens.spacing04 }}>
          <InlineGroup>
            <span style={{ fontSize: designTokens.gridFontSize, color: designTokens.textPlaceholder }}>
              共 {sortedCharacteristics.length} 个属性
            </span>
          </InlineGroup>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateBinding}>
            关联属性
          </Button>
        </div>

        {/* Role descriptions for understanding */}
        {sortedCharacteristics.length > 0 && (
          <div style={{ display: 'flex', gap: designTokens.spacing05, marginBottom: designTokens.spacing04 }}>
            {(['FIXED', 'VARIANT', 'DERIVED'] as const).map((role) => {
              const count = sortedCharacteristics.filter((ec: EntityCharacteristicRecord) => ec.role === role).length;
              if (count === 0) return null;
              const cfg = ROLE_LABELS[role];
              return (
                <div key={role} style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
                  <Tag color={cfg!.color} style={{ margin: 0, fontSize: designTokens.fontSizeCaption }}>{cfg!.text} ({count})</Tag>
                  <span>{ROLE_DESCRIPTIONS[role]}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* AG Grid or empty state */}
        {sortedCharacteristics.length > 0 ? (
          <div className={styles.styled}>
            <AgGridCrudPage<EntityCharacteristicRecord>
              rowData={sortedCharacteristics}
              columnDefs={columnDefs}
              defaultColDef={defaultColDef}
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
          <div style={{ padding: designTokens.spacing08, textAlign: 'center' }}>
            <Empty description={false} image={Empty.PRESENTED_IMAGE_SIMPLE} />
            <Typography.Text type="secondary">尚未配置属性</Typography.Text>
          </div>
        )}
      </div>

      {/* ── Attribute Binding Modal ── */}
      <Modal
        title={bindDrawer.mode === 'create' ? '添加属性' : '编辑属性绑定'}
        open={bindDrawer.open}
        onCancel={() => { setBindDrawer({ open: false, mode: 'create' }); bindForm.resetFields(); }}
        width={384}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: designTokens.spacing03 }}>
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: designTokens.spacing05 }}>
            {bindDrawer.mode === 'create' ? (
              <Form.Item name="characteristicId" label="选择属性" rules={[{ required: true, message: '请选择要绑定的属性' }]} className={styles.gridColumn}>
                <Select
                  placeholder="搜索并选择属性"
                  showSearch={{ optionFilterProp: 'label' }}
                  options={availableCharacteristics.map((c) => ({
                    label: `${c.name} (${c.code})`,
                    value: c.id,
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
                <span style={{ fontSize: designTokens.fontSizeBody }}>
                  {bindDrawer.record?.characteristic?.name || '-'}
                </span>
              </Form.Item>
            )}

            {/* Role select -- filtered by allowedRoles of the selected characteristic */}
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
                  value: key,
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
              <Input.TextArea rows={2} placeholder="留空表示始终可见" style={{ fontFamily: designTokens.fontFamilyMono }} />
            </Form.Item>

            {/* Derived formula -- only show when role is DERIVED */}
            <Form.Item noStyle shouldUpdate={(prev, cur) => prev.role !== cur.role}>
              {({ getFieldValue }) => {
                if (getFieldValue('role') !== 'DERIVED') return null;
                return (
                  <>
                    <Form.Item name="derivedFormula" label="公式表达式" className={styles.gridColumn}>
                      <Input placeholder="如: width * height / 1000000" style={{ fontFamily: designTokens.fontFamilyMono }} />
                    </Form.Item>
                    <Form.Item name="formulaDescription" label="公式说明">
                      <Input placeholder="如: 面积计算" />
                    </Form.Item>
                    <Form.Item name="dependsOnCodes" label="依赖属性编码（逗号分隔）">
                      <Input placeholder="如: width,height" style={{ fontFamily: designTokens.fontFamilyMono }} />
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

export default EntityCharacteristicsPanel;
