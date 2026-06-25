import { Modal } from '@pane/web-core';
import { Form, Input } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import styles from './DefinitionFormModal.module.css';

/** 流程定义表单字段值 */
export interface DefinitionFormValues {
  name: string;
  flowCode: string;
  businessType: string;
  description?: string;
  modelJsonText: string;
  formConfigText?: string;
}

interface DefinitionFormModalProps {
  /** 弹窗是否打开 */
  open: boolean;
  /** 当前是否为编辑模式（影响 flowCode 是否可改） */
  isEditing: boolean;
  /** 表单实例（外部持有，便于跨组件 setFieldsValue） */
  form: FormInstance<DefinitionFormValues>;
  /** 提交按钮 loading 状态 */
  confirmLoading?: boolean;
  /** 取消回调 */
  onCancel: () => void;
  /** 确认回调 */
  onOk: () => void;
}

/** 流程定义新建 / 编辑弹窗（MVP 阶段使用 JSON textarea 替代可视化设计器） */
export function DefinitionFormModal({
  open,
  isEditing,
  form,
  confirmLoading,
  onCancel,
  onOk,
}: DefinitionFormModalProps) {
  return (
    <Modal
      title={isEditing ? '编辑流程定义' : '新建流程定义'}
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={confirmLoading}
      destroyOnHidden
      width={680}
    >
      <Form<DefinitionFormValues> form={form} layout="vertical" className={styles.form}>
        <Form.Item
          name="name"
          label="流程名称"
          rules={[
            { required: true, message: '请输入流程名称' },
            { max: 200, message: '最多 200 字符' },
          ]}
        >
          <Input placeholder="如：物料新增审批" />
        </Form.Item>
        <Form.Item
          name="flowCode"
          label="流程编码"
          rules={[
            { required: true, message: '请输入流程编码' },
            { max: 60, message: '最多 60 字符' },
          ]}
        >
          <Input placeholder="如：ITEM_CREATE_APPROVAL" disabled={isEditing} />
        </Form.Item>
        <Form.Item
          name="businessType"
          label="业务类型"
          rules={[
            { required: true, message: '请输入业务类型' },
            { max: 60, message: '最多 60 字符' },
          ]}
          extra="如 ITEM / BOM / LEAVE / EXPENSE 等"
        >
          <Input placeholder="如：ITEM" />
        </Form.Item>
        <Form.Item name="description" label="流程描述">
          <Input.TextArea rows={2} placeholder="可选：业务背景与说明" />
        </Form.Item>
        <Form.Item
          name="modelJsonText"
          label="modelJson（执行模型）"
          rules={[{ required: true, message: '请输入 modelJson' }]}
          extra="JSON 对象，需包含 nodes 与 transitions（MVP 阶段不提供可视化设计器）"
        >
          <Input.TextArea
            rows={10}
            spellCheck={false}
            className={styles.monoTextarea}
          />
        </Form.Item>
        <Form.Item
          name="formConfigText"
          label="formConfig（关联页面 URL）"
          extra={'可选 JSON 对象，如 {"formPageUrl":"/items/new","detailPageUrl":"/items/:id"}'}
        >
          <Input.TextArea
            rows={4}
            spellCheck={false}
            className={styles.monoTextarea}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
