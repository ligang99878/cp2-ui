import { App, DatePicker, Form, Input, InputNumber, Modal, Select } from 'antd';
import React, { useMemo, useState } from 'react';

import {
  useCreatePaymentMutation,
  useReceivableAccountsQuery,
  usePayableAccountsQuery,
} from '@/hooks/useFinanceQueries';


// ── Types ─────────────────────────────────────────────────────────

interface CreatePaymentModalProps {
  open: boolean;
  paymentType: 'RECEIPT' | 'DISBURSEMENT';
  onClose: () => void;
  onSuccess?: () => void;
}

// ── Constants ─────────────────────────────────────────────────────

const PAYMENT_METHOD_OPTIONS = [
  { value: 'BANK_TRANSFER', label: '银行转账' },
  { value: 'CASH', label: '现金' },
  { value: 'CHECK', label: '支票' },
  { value: 'ONLINE', label: '在线支付' },
];

// ── Component ─────────────────────────────────────────────────────

const CreatePaymentModal: React.FC<CreatePaymentModalProps> = ({
  open,
  paymentType,
  onClose,
  onSuccess,
}) => {
  const { message } = App.useApp();
  const createPayment = useCreatePaymentMutation();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const isReceipt = paymentType === 'RECEIPT';

  // 根据 paymentType 获取对应账户列表
  const { data: receivableData } = useReceivableAccountsQuery(
    isReceipt ? { pageSize: 200 } : undefined,
  );
  const { data: payableData } = usePayableAccountsQuery(
    !isReceipt ? { pageSize: 200 } : undefined,
  );

  const accountOptions = useMemo(() => {
    const rawData = isReceipt ? receivableData : payableData;
    if (!rawData) return [];
    const list = Array.isArray(rawData) ? rawData : (rawData as Record<string, unknown>).data;
    if (!Array.isArray(list)) return [];
    return list.map((item: Record<string, unknown>) => ({
      value: item.id as string,
      label: `${item.partnerName as string} (${isReceipt ? '应收' : '应付'})`,
    }));
  }, [isReceipt, receivableData, payableData]);

  return (
    <Modal
      title={isReceipt ? '新建收款' : '新建付款'}
      open={open}
      onCancel={onClose}
      onOk={async () => {
        try {
          const values = await form.validateFields();
          setConfirmLoading(true);
          await createPayment.mutateAsync({
            accountId: values.accountId,
            paymentType,
            amount: values.amount,
            paymentMethod: values.paymentMethod || undefined,
            referenceNo: values.referenceNo || undefined,
            paymentDate: values.paymentDate?.toISOString?.() ?? values.paymentDate,
            remark: values.remark || undefined,
            idempotencyKey: crypto.randomUUID(),
          });
          message.success(isReceipt ? '收款单创建成功' : '付款单创建成功');
          onSuccess?.();
          onClose();
        } catch (error) {
          if (error && typeof error === 'object' && 'errorFields' in error) return;
          if (error instanceof Error) message.error(`创建失败: ${error.message}`);
        } finally {
          setConfirmLoading(false);
        }
      }}
      confirmLoading={confirmLoading}
      okText="创建"
      destroyOnHidden
      width={520}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="accountId"
          label="选择账户"
          rules={[{ required: true, message: '请选择账户' }]}
        >
          <Select
            placeholder="搜索并选择账户"
            options={accountOptions}
            showSearch
            filterOption={(input: string, option?: { label?: string }) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
          />
        </Form.Item>
        <Form.Item
          name="amount"
          label="金额"
          rules={[
            { required: true, message: '请输入金额' },
            { type: 'number', min: 0.01, message: '金额必须大于 0' },
          ]}
        >
          <InputNumber precision={2} min={0.01} prefix="¥" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="paymentMethod"
          label={isReceipt ? '收款方式' : '付款方式'}
          rules={[{ required: true, message: '请选择收付款方式' }]}
        >
          <Select placeholder="请选择" options={PAYMENT_METHOD_OPTIONS} />
        </Form.Item>
        <Form.Item name="referenceNo" label="流水号">
          <Input placeholder="银行流水号/支票号" maxLength={100} />
        </Form.Item>
        <Form.Item name="paymentDate" label={isReceipt ? '收款日期' : '付款日期'}>
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea placeholder="可选，填写备注信息" rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreatePaymentModal;
