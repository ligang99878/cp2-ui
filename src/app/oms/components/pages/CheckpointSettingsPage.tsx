import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag, type CrudAction, useSiteConfig, Modal, PaneCard } from '@pane/web-core';
import { ORDER_STATUS_OPTIONS, ORDER_SETTING_META } from '@pane-pane-order/shared';
import { Switch, App, Typography, Form, InputNumber, Checkbox, Tooltip, Input, Select, Button } from 'antd';
import type { ICellRendererParams } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

import styles from './CheckpointSettingsPage.module.css';

const { Text } = Typography;

// ── 类型定义 ──────────────────────────────────────────────────────

interface OrderSettingRow {
  id: string;
  tenant_id: string | null;
  setting_scope: string;
  setting_key: string;
  /** enabled 字段是否被系统锁定（始终为 true、前端不可修改） */
  locked_enabled?: boolean;
  setting_value: Record<string, unknown>;
  setting_desc: string | null;
  seq_no: number;
  created_by: string;
  created_at: string;
  updated_by: string | null;
  updated_at: string | null;
  [key: string]: unknown;
}

// ── 常量配置 ──────────────────────────────────────────────────────

/** 定金卡点状态选项（从 ORDER_STATUS_OPTIONS 过滤派生） */
const DEPOSIT_STATUS_VALUES = new Set(['PENDING', 'PRODUCTION_CONFIRM']);
const DEPOSIT_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter(
  (opt) => DEPOSIT_STATUS_VALUES.has(opt.value),
);

/** 尾款卡点状态选项（从 ORDER_STATUS_OPTIONS 过滤派生，COMPLETED 是终态不设卡点） */
const BALANCE_STATUS_VALUES = new Set([
  'PRODUCED', 'WAREHOUSED', 'PENDING_SORT',
  'PENDING_SHIP', 'SHIPPED', 'RECEIVED',
]);
const BALANCE_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter(
  (opt) => BALANCE_STATUS_VALUES.has(opt.value),
);

/** 状态值 → 中文标签映射（从 ORDER_STATUS_OPTIONS 全量构建） */
const STATUS_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

/** 自定义产品字段数据类型选项 */
const FIELD_TYPE_OPTIONS = [
  { value: 'text', label: '文本' },
  { value: 'number', label: '数字' },
  { value: 'boolean', label: '布尔值' },
  { value: 'select', label: '下拉选择' },
];

/** 单位下拉选项 */
const UNIT_OPTIONS = [
  { value: 'mm', label: '毫米(mm)' },
  { value: 'cm', label: '厘米(cm)' },
  { value: 'm', label: '米(m)' },
  { value: 'm²', label: '平方米(m²)' },
  { value: 'kg', label: '千克(kg)' },
  { value: 'g', label: '克(g)' },
  { value: '个', label: '个' },
  { value: '件', label: '件' },
  { value: '套', label: '套' },
  { value: '片', label: '片' },
];

/** 是否必填选项 */
const REQUIRED_OPTIONS = [
  { value: true, label: '必填' },
  { value: false, label: '可选' },
];

/** 格式化用户显示 */
function formatUser(userId: string | null): string {
  if (!userId || userId === '0' || userId === 'system') return '系统';
  return userId;
}

/** 格式化日期显示 */
function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-';
  return dayjs(dateStr).format('YYYY-MM-DD HH:mm');
}

/** 生成配置值的摘要文本 */
function getValueSummary(key: string, value: Record<string, unknown>): string {
  switch (key) {
    case 'auto_archive_after_complete':
      return value.days ? `${value.days} 天` : '';
    case 'deposit_pay_check_status':
    case 'balance_pay_check_status': {
      const statuses = value.statuses as string[] | undefined;
      if (!statuses || statuses.length === 0) return '';
      return statuses.map((s) => STATUS_LABEL_MAP[s] || s).join('、');
    }
    case 'custom_product_fields': {
      const fields = value.fields as { name: string }[] | undefined;
      if (!fields || fields.length === 0) return '未配置';
      return fields.map((f) => f.name).join('、');
    }
    case 'order_type_list': {
      const types = value.types as { label: string }[] | undefined;
      if (!types || types.length === 0) return '未配置';
      return types.map((t) => t.label).join('、');
    }
    default:
      return '';
  }
}

// ── 编辑 Modal 内容（多态表单，按 setting_key 渲染不同表单结构） ──

interface EditFormProps {
  record: OrderSettingRow;
  form: ReturnType<typeof Form.useForm>[0];
}

 
function EditFormContent({ record, form }: EditFormProps) {
  const key = record.setting_key;

  switch (key) {
    case 'auto_archive_after_complete':
      return (
        <>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item
            noStyle
            shouldUpdate={(prev, cur) => prev.enabled !== cur.enabled}
          >
            {() =>
              form.getFieldValue('enabled') ? (
                <Form.Item
                  name="days"
                  label="触发自动归档天数"
                  rules={[{ required: true, message: '请输入天数' }]}
                >
                  <InputNumber min={1} max={365} className={styles.w200} suffix="天" />
                </Form.Item>
              ) : null
            }
          </Form.Item>
        </>
      );

    case 'deposit_pay_check_status':
      return (
        <>
          <Form.Item
            name="statuses"
            label="检查状态"
            rules={[{ required: true, message: '请至少选择一个状态' }]}
          >
            <Checkbox.Group>
              <Space size="middle">
                {DEPOSIT_STATUS_OPTIONS.map((opt) => (
                  <Checkbox key={opt.value} value={opt.value}>
                    {opt.label}
                  </Checkbox>
                ))}
              </Space>
            </Checkbox.Group>
          </Form.Item>
        </>
      );

    case 'balance_pay_check_status':
      return (
        <>
          <Form.Item
            name="statuses"
            label="检查状态"
            rules={[{ required: true, message: '请至少选择一个状态' }]}
          >
            <Checkbox.Group>
              <Space orientation="vertical" size="middle">
                {BALANCE_STATUS_OPTIONS.map((opt) => (
                  <Checkbox key={opt.value} value={opt.value}>
                    {opt.label}
                  </Checkbox>
                ))}
              </Space>
            </Checkbox.Group>
          </Form.Item>
        </>
      );

    case 'custom_product_fields':
      return (
        <>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.List name="fields">
          {(fields, { add, remove }) => (
            <>
              {fields.length > 0 && (
                <table className={styles.mb8}>
                  <thead>
                    <tr className={styles.borderBottom}>
                      <th className={styles.weight500}>#</th>
                      <th className={styles.weight5002}>名称</th>
                      <th className={styles.weight5003}>类型</th>
                      <th className={styles.weight5004}>附加配置</th>
                      <th className={styles.weight5005}>必填</th>
                      <th className={styles.weight5006}>启用</th>
                      <th className={styles.weight5007}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field, index) => (
                      <tr key={field.key} className={styles.borderBottom2}>
                        <td className={styles.padded}>
                          <Text type="secondary" className={styles.text13}>{index + 1}</Text>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item
                            name={[field.name, 'name']}
                            rules={[{ required: true, message: '请输入' }]}
                            className={styles.mb0}
                          >
                            <Input placeholder="字段名称" size="small" />
                          </Form.Item>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item
                            name={[field.name, 'type']}
                            rules={[{ required: true, message: '请选择' }]}
                            className={styles.mb0}
                          >
                            <Select
                              placeholder="类型"
                              options={FIELD_TYPE_OPTIONS}
                              size="small"
                              onChange={() => {
                                form.setFieldValue(['fields', field.name, 'unit'], null);
                                form.setFieldValue(['fields', field.name, 'options'], null);
                              }}
                            />
                          </Form.Item>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item noStyle shouldUpdate={(prev, cur) => {
                            const prevType = prev?.fields?.[field.name]?.type;
                            const curType = cur?.fields?.[field.name]?.type;
                            return prevType !== curType;
                          }}>
                            {() => {
                              const fieldType = form.getFieldValue(['fields', field.name, 'type']);
                              if (fieldType === 'number') {
                                return (
                                  <Form.Item name={[field.name, 'unit']} className={styles.mb0}>
                                    <Select
                                      placeholder="单位"
                                      options={UNIT_OPTIONS}
                                      allowClear
                                      showSearch
                                      size="small"
                                    />
                                  </Form.Item>
                                );
                              }
                              if (fieldType === 'select') {
                                return (
                                  <Form.Item
                                    name={[field.name, 'options']}
                                    rules={[{ required: true, message: '请添加选项' }]}
                                    className={styles.mb0}
                                  >
                                    <Select
                                      mode="tags"
                                      placeholder="回车添加"
                                      open={false}
                                      size="small"
                                    />
                                  </Form.Item>
                                );
                              }
                              return <Text type="secondary" className={styles.styled}>-</Text>;
                            }}
                          </Form.Item>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item
                            name={[field.name, 'required']}
                            className={styles.mb0}
                          >
                            <Select options={REQUIRED_OPTIONS} size="small" />
                          </Form.Item>
                        </td>
                        <td className={styles.padded3}>
                          <Form.Item
                            name={[field.name, 'enabled']}
                            valuePropName="checked"
                            getValueProps={(value) => ({ checked: value !== false })}
                            className={styles.mb0}
                          >
                            <Switch size="small" />
                          </Form.Item>
                        </td>
                        <td className={styles.padded3}>
                          <Button
                            type="text"
                            danger
                            size="small"
                            icon={<DeleteOutlined />}
                            onClick={() => remove(field.name)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <Button
                type="dashed"
                block
                size="small"
                icon={<PlusOutlined />}
                onClick={() => add({ name: '', type: 'text', unit: null, required: false, options: null, enabled: true })}
              >
                添加字段
              </Button>
            </>
          )}
        </Form.List>
        </>
      );

    case 'order_type_list': {
      // 已保存的编码集合：这些编码可能已被订单引用，不允许修改
      const savedValues = new Set(
        (Array.isArray(record.setting_value?.types) ? record.setting_value.types : [])
          .map((t: { value?: string }) => t.value as string)
          .filter(Boolean),
      );
      return (
        <Form.List name="types">
          {(fields, { add, remove }) => (
            <>
              {fields.length > 0 && (
                <table className={styles.mb8}>
                  <thead>
                    <tr className={styles.borderBottom}>
                      <th className={styles.weight500}>#</th>
                      <th className={styles.weight5008}>编码</th>
                      <th className={styles.weight5004}>名称</th>
                      <th className={styles.weight5006}>启用</th>
                      <th className={styles.weight5007}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field, index) => (
                      <tr key={field.key} className={styles.borderBottom2}>
                        <td className={styles.padded}>
                          <Text type="secondary" className={styles.text13}>{index + 1}</Text>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item
                            name={[field.name, 'value']}
                            rules={[
                              { required: true, message: '请输入' },
                              { pattern: /^[a-zA-Z][a-zA-Z0-9_]*$/, message: '仅英文字母、数字和下划线，须以字母开头' },
                            ]}
                            className={styles.mb0}
                          >
                            <Input placeholder="类型编码" size="small" disabled={savedValues.has(form.getFieldValue(['types', field.name, 'value']))} />
                          </Form.Item>
                        </td>
                        <td className={styles.padded2}>
                          <Form.Item
                            name={[field.name, 'label']}
                            rules={[{ required: true, message: '请输入' }]}
                            className={styles.mb0}
                          >
                            <Input placeholder="类型名称" size="small" />
                          </Form.Item>
                        </td>
                        <td className={styles.padded3}>
                          <Form.Item
                            name={[field.name, 'enabled']}
                            valuePropName="checked"
                            getValueProps={(value) => ({ checked: value !== false })}
                            className={styles.mb0}
                          >
                            <Switch size="small" />
                          </Form.Item>
                        </td>
                        <td className={styles.padded3}>
                          <Button
                            type="text"
                            danger
                            size="small"
                            icon={<DeleteOutlined />}
                            onClick={() => remove(field.name)}
                            disabled={fields.length <= 1}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <Button
                type="dashed"
                block
                size="small"
                icon={<PlusOutlined />}
                onClick={() => add({ value: '', label: '', enabled: true })}
              >
                添加类型
              </Button>
            </>
          )}
        </Form.List>
      );
    }

    default:
      // auto_pay_* 等类型：仅开关；locked_enabled 时不允许关闭
      return (
        <Form.Item name="enabled" label="启用" valuePropName="checked">
          <Switch disabled={record.locked_enabled} />
        </Form.Item>
      );
  }
}

// ── 列覆盖（基于 ORDER_SETTING_META，保留自定义 filter / cellRenderer / sortable / flex） ──

const columnOverrides = {
  seqNo: {
    filter: 'agNumberColumnFilter',
    sortable: true,
  },
  settingScope: {
    filter: 'agTextColumnFilter',
    cellRenderer: (params: ICellRendererParams) => <Tag>{params.value}</Tag>,
  },
  settingValue: {
    filter: 'agTextColumnFilter',
    cellRenderer: (params: ICellRendererParams) => {
      const val = params.value as Record<string, unknown>;
      const record = params.data as Record<string, unknown>;
      const settingKey = record.settingKey as string;
      const summary = getValueSummary(settingKey, val);
      const locked = Boolean((record as OrderSettingRow).locked_enabled);
      const enabled = locked || Boolean(val?.enabled);
      return (
        <Space>
          <Tag color={enabled ? 'green' : 'default'}>
            {enabled ? '已启用' : '未启用'}
          </Tag>
          {summary && (
            <Text type="secondary" className={styles.text12}>
              {summary}
            </Text>
          )}
        </Space>
      );
    },
  },
  settingDesc: {
    filter: 'agTextColumnFilter',
    flex: 1,
    cellRenderer: (params: ICellRendererParams) => {
      const desc = params.value as string | null;
      return desc ? (
        <Tooltip title={desc}>
          <span>{desc}</span>
        </Tooltip>
      ) : '-';
    },
  },
  createdBy: {
    filter: 'agTextColumnFilter',
    cellRenderer: (params: ICellRendererParams) => formatUser(params.value as string),
  },
  createdAt: {
    filter: 'agDateColumnFilter',
    sortable: true,
    cellRenderer: (params: ICellRendererParams) => formatDate(params.value as string),
  },
  updatedBy: {
    filter: 'agTextColumnFilter',
    cellRenderer: (params: ICellRendererParams) => formatUser(params.value as string | null),
  },
  updatedAt: {
    filter: 'agDateColumnFilter',
    sortable: true,
    cellRenderer: (params: ICellRendererParams) => formatDate(params.value as string | null),
  },
};

// ── 主组件 ──────────────────────────────────────────────────────

export default function CheckpointSettingsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();

  const [editingRecord, setEditingRecord] = useState<OrderSettingRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [form] = Form.useForm();

  const refresh = useCallback(() => setRefreshKey((prev) => prev + 1), []);

  // Modal 渲染后再填充表单（destroyOnHidden + preserve=false 下，字段需先挂载）
  useEffect(() => {
    if (editingRecord) {
      const timer = setTimeout(() => {
        const values = { ...editingRecord.setting_value };
        if (editingRecord.locked_enabled) {
          values.enabled = true;
        }
        // 过滤旧数据中可能包含的无效状态值（如已移除的 COMPLETED）
        if (Array.isArray(values.statuses)) {
          const validSet =
            editingRecord.setting_key === 'deposit_pay_check_status'
              ? DEPOSIT_STATUS_VALUES
              : BALANCE_STATUS_VALUES;
          values.statuses = (values.statuses as string[]).filter((s) =>
            validSet.has(s),
          );
        }
        // custom_product_fields：三阶段赋值
        // 第一阶段：设置 enabled + fields 数组（创建 Form.List 行并携带 type，触发条件渲染）
        // 第二阶段：填充嵌套字段值（name、type、required 等直属字段）
        // 第三阶段：再次赋值（确保条件渲染的 unit/options 字段已挂载并能接收值）
        if (editingRecord.setting_key === 'custom_product_fields') {
          form.setFieldsValue({ enabled: values.enabled, fields: values.fields || [] });
          setTimeout(() => {
            form.setFieldsValue(values);
            // 条件渲染字段（unit/options）需要额外渲染周期才能注册到 form store
            setTimeout(() => {
              form.setFieldsValue(values);
            }, 150);
          }, 100);
        } else if (editingRecord.setting_key === 'order_type_list') {
          // order_type_list 使用 Form.List，需要两阶段赋值：
          // 第一阶段：创建 Form.List 行
          form.setFieldsValue({ types: values.types || [] });
          // 第二阶段：填充嵌套字段值（value、label、enabled）
          setTimeout(() => {
            form.setFieldsValue(values);
          }, 100);
        } else {
          // 先设置 enabled，让条件渲染的子字段挂载，再设置剩余值
          form.setFieldsValue({ enabled: values.enabled });
          // 下一个事件循环中设置完整值（确保条件渲染的字段已挂载）
          setTimeout(() => {
            form.setFieldsValue(values);
          });
        }
      });
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [editingRecord, form]);

  // 保存编辑
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      // 定金/尾款卡点 enabled 强制为 true（locked_enabled 项不显示 Switch，需补充该值）
      if (editingRecord!.locked_enabled) {
        values.enabled = true;
      }
      // 自定义产品字段：规范化数据（清除类型不匹配的 unit/options）
      if (editingRecord!.setting_key === 'custom_product_fields' && Array.isArray(values.fields)) {
        values.fields = values.fields.map((f: Record<string, unknown>) => ({
          ...f,
          unit: f.type === 'number' ? (f.unit || null) : null,
          options: f.type === 'select' ? (f.options || null) : null,
          required: Boolean(f.required),
          enabled: f.enabled !== false,
        }));
      }
      // 订单类型：规范化数据 + 至少一个启用校验
      if (editingRecord!.setting_key === 'order_type_list' && Array.isArray(values.types)) {
        values.types = values.types.map((t: Record<string, unknown>) => ({
          ...t,
          value: ((t.value as string) || '').trim(),
          label: ((t.label as string) || '').trim(),
          enabled: t.enabled !== false,
        }));
        const enabledCount = values.types.filter((t: Record<string, unknown>) => t.enabled !== false).length;
        if (enabledCount === 0) {
          message.warning('至少保留一个启用的订单类型');
          return;
        }
      }
      setSaving(true);
      await apiClient.put(`/sales-orders/settings/${editingRecord!.setting_key}`, {
        setting_value: values,
      });
      message.success('保存成功');
      setEditingRecord(null);
      form.resetFields();
      refresh();
    } catch (err: unknown) {
      const e = err as { errorFields?: unknown; data?: { message?: string }; message?: string };
      if (e?.errorFields) return; // 表单校验失败，不处理
      // apiClient error interceptor 将错误数据放在 err.data 上，而非 err.response.data
      const serverMsg = (e?.data as { message?: string })?.message;
      message.error(serverMsg || e?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 关闭 Modal
  const handleCancel = () => {
    setEditingRecord(null);
    form.resetFields();
  };

  // 行操作：编辑
  const actions: CrudAction[] = useMemo(
    () => [
      {
        key: 'edit',
        label: '编辑',
        type: 'edit' as const,
        scope: 'row' as const,
        onClick: (records: Record<string, unknown>[]) => {
          setEditingRecord(records[0] as OrderSettingRow);
        },
      },
    ],
    [],
  );

  return (
    <div className="page-panels-layout">
      <PaneCard className="panel-content">
      <AgGridCrudPage
        key={refreshKey}
        meta={ORDER_SETTING_META}
        columnOverrides={columnOverrides}
        actions={actions}
      />

      {/* 自定义编辑 Modal（多态表单，CrudFormDrawer 无法处理） */}
      <Modal
        title={`编辑 - ${editingRecord?.setting_scope || editingRecord?.setting_key || ''}`}
        open={editingRecord !== null}
        onOk={handleSave}
        onCancel={handleCancel}
        confirmLoading={saving}
        destroyOnHidden
        width={editingRecord?.setting_key === 'custom_product_fields' ? 860
          : editingRecord?.setting_key === 'order_type_list' ? 660
          : undefined}
        styles={editingRecord?.setting_key === 'custom_product_fields' || editingRecord?.setting_key === 'order_type_list' ? {
          body: { maxHeight: 'calc(80vh - 110px)', overflowY: 'auto' },
        } : undefined}
      >
        {editingRecord?.setting_desc && (
          <Text type="secondary" className={styles.mb16}>
            {editingRecord.setting_desc}
          </Text>
        )}
        <Form form={form} layout="vertical" preserve={false}>
          <EditFormContent record={editingRecord!} form={form} />
        </Form>
      </Modal>
      </PaneCard>
    </div>
  );
}
