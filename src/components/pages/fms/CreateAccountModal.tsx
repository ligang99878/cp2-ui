import { App, Button, Drawer, Form, Select } from 'antd';
import { designTokens } from '@pane/web-core/styles/design-tokens';
import React, { useMemo, useState } from 'react';

import * as accountMock from '@/mocks/partner-account-mock';
import { CUSTOMER_PARTNERS } from '@/mocks/partner-dropdown-mock';

interface CreateAccountDrawerProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const CreateAccountModal: React.FC<CreateAccountDrawerProps> = ({ open, onClose, onSaved }) => {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  /** 业务伙伴下拉选项（支持模糊搜索） */
  const partnerOptions = useMemo(
    () =>
      CUSTOMER_PARTNERS.map((p) => ({
        value: p.id,
        label: `${p.code} - ${p.name}`,
      })),
    [],
  );

  return (
    <Drawer
      title="开户"
      open={open}
      onClose={onClose}
      size={680}
      destroyOnHidden
      extra={
        <>
          <Button onClick={onClose} style={{ marginRight: designTokens.spacing03 }}>取消</Button>
          <Button type="primary" loading={confirmLoading} onClick={async () => {
            try {
              const values = await form.validateFields();
              setConfirmLoading(true);
              const partner = CUSTOMER_PARTNERS.find((p) => p.id === values.partnerId);
              accountMock.insertOne({
                partnerId: values.partnerId,
                partnerName: partner?.name ?? '',
                accountType: values.accountType,
                creditLimit: null,
                balance: 0,
                frozenAmount: null,
                availableBalance: 0,
              });
              onSaved();
              onClose();
            } catch (error) {
              if (error && typeof error === 'object' && 'errorFields' in error) return;
              if (error instanceof Error) message.error(`新建账户失败: ${error.message}`);
            } finally {
              setConfirmLoading(false);
            }
          }}>保存</Button>
        </>
      }
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="partnerId"
          label="业务伙伴"
          rules={[{ required: true, message: '请选择业务伙伴' }]}
        >
          <Select
            placeholder="请搜索或选择业务伙伴"
            options={partnerOptions}
            showSearch
            filterOption={(input: string, option?: { label?: string }) =>
              (option?.label as string)?.toLowerCase().includes(input.toLowerCase()) ?? false}
          />
        </Form.Item>
        <Form.Item
          name="accountType"
          label="账户类型"
          rules={[{ required: true, message: '请选择账户类型' }]}
        >
          <Select
            placeholder="请选择账户类型"
            options={[
              { value: 'CREDIT', label: '信用金' },
              { value: 'SAVINGS', label: '储蓄金' },
            ]}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
};

export default CreateAccountModal;
