import { Modal } from '@pane/web-core';
import { Form, Input, DatePicker, App } from 'antd';
import dayjs from 'dayjs';
import React, { useEffect } from 'react';

import type {
  CustomerAgreement,
  CreateAgreementPayload,
  UpdateAgreementPayload,
} from '../../../services/pricing-api';
import { createAgreement, updateAgreement } from '../../../services/pricing-api';

import styles from './AgreementFormModal.module.css';
import CustomerSelector from './selectors/CustomerSelector';


const { TextArea } = Input;
const { RangePicker } = DatePicker;

/** 协议表单弹窗属性（Agreement form modal props） */
interface AgreementFormModalProps {
  /** 弹窗是否打开（modal visibility） */
  open: boolean;
  /** 编辑记录，null 表示新建（editing record, null means create） */
  editingRecord: CustomerAgreement | null;
  /** 取消回调（cancel callback） */
  onCancel: () => void;
  /** 成功回调（success callback） */
  onSuccess: () => void;
}

/**
 * 客户协议创建/编辑弹窗（Agreement Create/Edit Modal）
 *
 * 创建和编辑复用同一组件，根据 editingRecord 是否为 null 判断模式。
 */
export default function AgreementFormModal({
  open,
  editingRecord,
  onCancel,
  onSuccess,
}: AgreementFormModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const isEdit = !!editingRecord;

  // 表单初始化（Initialize form on open/edit change）
  useEffect(() => {
    if (open) {
      if (editingRecord) {
        form.setFieldsValue({
          code: editingRecord.code,
          name: editingRecord.name,
          customerId: editingRecord.customerId,
          customerName: editingRecord.customerName,
          effectiveRange: [
            editingRecord.effectiveFrom ? dayjs(editingRecord.effectiveFrom) : null,
            editingRecord.effectiveTo ? dayjs(editingRecord.effectiveTo) : null,
          ],
          description: editingRecord.description || '',
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, editingRecord, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const [effectiveFrom, effectiveTo] = values.effectiveRange || [];

      if (isEdit && editingRecord) {
        const payload: UpdateAgreementPayload = {
          code: values.code,
          name: values.name,
          customerId: values.customerId,
          customerName: values.customerName,
          effectiveFrom: effectiveFrom ? effectiveFrom.format('YYYY-MM-DD') : undefined,
          effectiveTo: effectiveTo ? effectiveTo.format('YYYY-MM-DD') : undefined,
          description: values.description || undefined,
        };
        await updateAgreement(editingRecord.id, payload);
        message.success('更新成功');
      } else {
        const payload: CreateAgreementPayload = {
          code: values.code,
          name: values.name,
          customerId: values.customerId,
          customerName: values.customerName,
          effectiveFrom: effectiveFrom ? effectiveFrom.format('YYYY-MM-DD') : '',
          effectiveTo: effectiveTo ? effectiveTo.format('YYYY-MM-DD') : '',
          description: values.description || undefined,
        };
        await createAgreement(payload);
        message.success('创建成功');
      }
      onSuccess();
    } catch (err: unknown) {
      // 表单校验失败时不提示（do not show message when form validation fails）
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(isEdit ? '更新失败' : '创建失败');
    }
  };

  return (
    <Modal
      title={isEdit ? '编辑协议' : '新建协议'}
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      width={560}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false} className={styles.formMarginTop}>
        <Form.Item
          name="code"
          label="协议编号"
          rules={[{ required: true, message: '请输入协议编号' }]}
        >
          <Input placeholder="请输入唯一编号" maxLength={50} disabled={isEdit} />
        </Form.Item>

        <Form.Item
          name="name"
          label="协议名称"
          rules={[{ required: true, message: '请输入协议名称' }]}
        >
          <Input placeholder="请输入协议名称" maxLength={200} />
        </Form.Item>

        <Form.Item
          name="customerId"
          label="客户"
          rules={[{ required: true, message: '请选择客户' }]}
        >
          <CustomerSelector
            placeholder="请选择客户"
            onChange={(_id, option) => {
              form.setFieldsValue({ customerName: option?.name || '' });
            }}
          />
        </Form.Item>

        <Form.Item name="customerName" hidden>
          <Input />
        </Form.Item>

        <Form.Item
          name="effectiveRange"
          label="有效期"
          rules={[{ required: true, message: '请选择有效期范围' }]}
        >
          <RangePicker
            className={styles.fullWidth}
            placeholder={['生效起始日期', '生效截止日期']}
          />
        </Form.Item>

        <Form.Item name="description" label="说明">
          <TextArea placeholder="请输入说明（可选）" rows={3} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
