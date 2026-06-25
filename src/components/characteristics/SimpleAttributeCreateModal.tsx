/**
 * SimpleAttributeCreateModal — 平台侧极简「扩展属性」创建 Modal
 *
 * 用于物料分类 / 工序分类编辑页的「扩展属性」Tab，
 * 体现「属性跟着分类走」的理念：用户在分类下定义可用的属性维度。
 *
 * 字段：name（必填）、unitId（可选）、allowedRoles（角色）。派生公式请在属性面板下方编辑。
 *
 * 行为：
 *   1. POST /api/platform/characteristics/simple 创建属性（后端自动推导 dataType / code）
 *   2. 若提供 categoryId，则随后调用 /api/char-bindings/batch-multi 自动绑定到该分类
 */

import { EavTargetType } from '@pane/shared';
import { Modal } from '@pane/web-core';
import { Collapse, Form, Input, Select, TreeSelect, Checkbox, App } from 'antd';
import React from 'react';

import styles from './SimpleAttributeCreateModal.module.css';

import { DATA_TYPE_OPTIONS } from '@/constants/enum-display';
import { REFERENCE_TARGET_OPTIONS, useReferenceTreeQuery } from '@/hooks/useSharedQueries';
import {
  usePlatformUnitsOfMeasureQuery,
  useCreateSimpleAttributeMutation,
  type PlatformCharacteristicResp,
} from '@/hooks/useInlineAttributeQueries';
import { usePlatformEntityFieldsQuery } from '@/hooks/usePlatformQueries';

// ── 类型定义 ────────────────────────────────────────────────────

/** 角色码（FIXED 固定值 / VARIANT 变体 / DERIVED 派生） */
const ROLE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'FIXED', label: '固定值' },
  { value: 'VARIANT', label: '变体' },
  { value: 'DERIVED', label: '派生' },
];

/** 绑定目标类型（与后端 char-bindings 的 entityTypeCode 一致） */
export type AttributeTargetType = EavTargetType;

export interface SimpleAttributeCreateModalProps {
  /** 是否打开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 创建成功回调，返回创建的属性数据 */
  onSuccess: (characteristic: PlatformCharacteristicResp) => void;
  /** 若提供则创建后自动绑定到该分类 ID */
  categoryId?: string;
  /** 绑定目标类型：物料分类 ITEM_CATEGORY / 工序分类 OPERATION_TYPE */
  targetType?: AttributeTargetType;
}

// ── 主组件 ───────────────────────────────────────────────────────

/** 平台侧极简扩展属性创建 Modal，可选自动绑定到指定分类 */
export default function SimpleAttributeCreateModal({
  open,
  onClose,
  onSuccess,
  categoryId,
  targetType,
}: SimpleAttributeCreateModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const selectedDataType = Form.useWatch('dataType', form);
  const selectedReferenceTarget = Form.useWatch('referenceTarget', form);

  // ── 计量单位下拉数据（仅在 Modal 打开时加载）─────────────────
  const { data: units } = usePlatformUnitsOfMeasureQuery(open);

  // 树形候选范围数据
  const { treeData, isHierarchical, isLoading: treeLoading } = useReferenceTreeQuery(
    selectedDataType === 'reference' && selectedReferenceTarget ? selectedReferenceTarget : '',
  );

  // 引用目标对象字段列表（用于展示字段 / 值字段选择）
  const { data: entityFields } = usePlatformEntityFieldsQuery(
    selectedDataType === 'reference' && selectedReferenceTarget ? selectedReferenceTarget : '',
  );
  const fieldOptions = (entityFields ?? []).map((f) => ({
    value: f.name,
    label: f.documentation?.trim() ? `${f.documentation}（${f.name}）` : f.name,
  }));

  // ── 创建（含可选绑定）──────────────────────────────────────
  const createMutation = useCreateSimpleAttributeMutation(categoryId, targetType);

  // ── 提交表单 ────────────────────────────────────────────────
  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const dataType: string = values.dataType;
      if (!dataType) {
        message.error('请选择数据类型');
        return;
      }
      const roles: string[] = values.allowedRoles?.length ? values.allowedRoles : ['FIXED', 'VARIANT'];
      const referenceFilter: Record<string, string> | undefined =
        values.referenceScopeCode?.trim()
          ? { parentCode: values.referenceScopeCode.trim() }
          : undefined;
      createMutation.mutate(
        {
          name: values.name,
          dataType,
          unitId: values.unitId || undefined,
          allowedRoles: roles,
          referenceTarget: dataType === 'reference' ? values.referenceTarget : undefined,
          referenceFilter: dataType === 'reference' ? referenceFilter : undefined,
          referenceDisplayField: dataType === 'reference' ? (values.referenceDisplayField || undefined) : undefined,
          referenceValueField: dataType === 'reference' ? (values.referenceValueField || undefined) : undefined,
          _targetType: targetType,
          _categoryId: categoryId,
        },
        {
          onSuccess: (data) => {
            message.success('扩展属性创建成功');
            onSuccess(data);
            onClose();
          },
          onError: (err: Error) => {
            // 优先取后端错误信息
            let dataMsg: string | undefined;
            if (err && typeof err === 'object' && 'data' in err) {
              const d = err.data;
              if (d && typeof d === 'object' && 'message' in d && typeof d.message === 'string') dataMsg = d.message;
            }
            // 后端旧版本可能返回含 /api/char-values 引用的误导文案：
            // 属性配置是 EAV schema（模式）定义，不存在实例。
            // 这里做前端降级，过滤掉该引用避免误导用户。
            const finalMsg = (dataMsg || err.message || '创建失败')
              .replace(/。实例级特征值请使用\s*\/api\/char-values\s*端点。?/g, '。');
            message.error(finalMsg);
          },
        },
      );
    } catch (err: unknown) {
      // antd 表单校验失败 — 字段级提示已显示，无需额外处理
      if (err && typeof err === 'object' && 'errorFields' in err) return;
    }
  };

  return (
    <Modal
      title="新建扩展属性"
      open={open}
      onCancel={onClose}
      onOk={() => { void handleOk(); }}
      okText="确认创建"
      cancelText="取消"
      confirmLoading={createMutation.isPending}
      width={480}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        className={styles.form}
        initialValues={{ allowedRoles: ['FIXED', 'VARIANT'], dataType: 'string' }}
        preserve={false}
      >
        <Form.Item
          name="name"
          label="属性名称"
          rules={[
            { required: true, message: '请输入属性名称' },
            { max: 60, message: '最多 60 个字符' },
          ]}
        >
          <Input placeholder="如：厚度、颜色" />
        </Form.Item>

        <Form.Item
          name="dataType"
          label="数据类型"
          rules={[{ required: true, message: '请选择数据类型' }]}
        >
          <Select
            options={[...DATA_TYPE_OPTIONS]}
            placeholder="选择数据类型"
          />
        </Form.Item>

        {selectedDataType === 'reference' && (
          <>
            <Form.Item
              name="referenceTarget"
              label="引用目标对象"
              rules={[{ required: true, message: '请选择引用目标对象' }]}
              extra="选中后，实例填写该属性时从对应类型中挑选一条记录，系统自动保存其编码并显示其名称。"
            >
              <Select
                showSearch={{ optionFilterProp: 'label' }}
                options={[...REFERENCE_TARGET_OPTIONS]}
                placeholder="选择可引用的对象类型"
                onChange={() => {
                  form.setFieldsValue({ referenceScopeCode: undefined, referenceDisplayField: undefined, referenceValueField: undefined });
                }}
              />
            </Form.Item>

            {selectedReferenceTarget && isHierarchical && (
              <Collapse
                ghost
                size="small"
                items={[{
                  key: 'scope',
                  label: <span style={{ fontSize: 13, color: 'var(--color-text-secondary, #5c6c7e)' }}>候选范围（可选）— 限定在某个节点下</span>,
                  children: (
                    <Form.Item
                      name="referenceScopeCode"
                      style={{ marginBottom: 0 }}
                      extra="选择后，候选列表只展示该节点下的子项；不选则显示全部。"
                    >
                      <TreeSelect
                        allowClear
                        showSearch
                        treeNodeFilterProp="title"
                        loading={treeLoading}
                        treeData={treeData}
                        placeholder="不限，显示全部"
                        treeDefaultExpandAll={false}
                      />
                    </Form.Item>
                  ),
                }]}
              />
            )}

            {selectedReferenceTarget && fieldOptions.length > 0 && (
              <div style={{ display: 'flex', gap: 8 }}>
                <Form.Item name="referenceDisplayField" label="展示字段" style={{ flex: 1, marginBottom: 8 }} extra="UI 中显示给用户看的字段，默认 name">
                  <Select
                    allowClear
                    showSearch={{ optionFilterProp: 'label' }}
                    options={fieldOptions}
                    placeholder="默认 name"
                  />
                </Form.Item>
                <Form.Item name="referenceValueField" label="值字段" style={{ flex: 1, marginBottom: 8 }} extra="实际保存/比较的字段，默认 code">
                  <Select
                    allowClear
                    showSearch={{ optionFilterProp: 'label' }}
                    options={fieldOptions}
                    placeholder="默认 code"
                  />
                </Form.Item>
              </div>
            )}
          </>
        )}

        <Form.Item name="unitId" label="单位（可选）">
          <Select
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            placeholder="选择单位"
            options={(units ?? []).map((u) => ({
              value: u.id,
              label: `${u.symbol || u.name}（${u.code}）`,
            }))}
          />
        </Form.Item>

        {/* ── 允许角色 ── */}
        <Form.Item
          name="allowedRoles"
          label="允许角色"
          rules={[{ required: true, message: '至少选择一种角色' }]}
        >
          <Checkbox.Group options={ROLE_OPTIONS} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
