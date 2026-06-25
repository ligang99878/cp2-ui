import { useAuthStore } from '@pane/web-core';
import { App, Form, Input, InputNumber, Modal } from 'antd';
import React, { useState } from 'react';

import { useCreditRevokeMutation, type PartnerAccount } from '@/hooks/useFinanceQueries';

interface CreditRevokeModalProps {
  open: boolean;
  account: PartnerAccount | null;
  onClose: () => void;
  onSuccess: () => void;
}

const CreditRevokeModal: React.FC<CreditRevokeModalProps> = ({ open, account, onClose, onSuccess }) => {
  const { message } = App.useApp();
  const user = useAuthStore((s) => s.user);
  const creditRevokeMutation = useCreditRevokeMutation();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  return (
    <Modal
      title={`信用扣减 — ${account?.partnerName ?? ''}`}
      open={open}
      onCancel={onClose}
      onOk={async () => {
        if (!account) return;
        try {
          const values = await form.validateFields();
          setConfirmLoading(true);
          await creditRevokeMutation.mutateAsync({
            accountId: account.id,
            amount: values.amount,
            operationType: 'CREDIT_REVOKE',
            remark: values.remark || undefined,
            idempotencyKey: crypto.randomUUID(),
            operatorId: user?.id,
            operatorName: user?.realName || user?.username,
          });
          message.success('信用扣减成功');
          onSuccess();
          onClose();
        } catch (error) {
          if (error && typeof error === 'object' && 'errorFields' in error) return;
          if (error instanceof Error) message.error(`信用扣减失败: ${error.message}`);
        } finally {
          setConfirmLoading(false);
        }
      }}
      confirmLoading={confirmLoading}
      okText="确认扣减"
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="amount"
          label="扣减金额"
          rules={[
            { required: true, message: '请输入扣减金额' },
            { type: 'number', min: 0.01, message: '金额必须大于 0' },
          ]}
        >
          <InputNumber precision={2} min={0.01} prefix="¥" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea placeholder="可选，填写操作备注" rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreditRevokeModal;
