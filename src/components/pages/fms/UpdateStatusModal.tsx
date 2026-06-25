import { Tag } from '@pane/web-core';
import { App, Form, Input, Modal, Select } from 'antd';
import React, { useMemo, useState } from 'react';

import styles from './UpdateStatusModal.module.css';

import { useUpdateAccountStatusMutation, type PartnerAccount } from '@/hooks/useFinanceQueries';


// ── Status helpers ────────────────────────────────────────────────

const STATUS_LABEL_MAP: Record<string, { label: string; color: string }> = {
  ACTIVE: { label: '激活', color: 'green' },
  FROZEN: { label: '冻结', color: 'blue' },
  CLOSED: { label: '关闭', color: 'red' },
};

/** 根据当前状态返回可选的目标状态列表 */
function getAvailableTargetStatuses(currentStatus: string): string[] {
  switch (currentStatus) {
    case 'ACTIVE':
      return ['FROZEN', 'CLOSED'];
    case 'FROZEN':
      return ['ACTIVE', 'CLOSED'];
    default:
      return [];
  }
}

// ── Component ─────────────────────────────────────────────────────

interface UpdateStatusModalProps {
  open: boolean;
  account: PartnerAccount | null;
  onClose: () => void;
  onSuccess: () => void;
}

const UpdateStatusModal: React.FC<UpdateStatusModalProps> = ({ open, account, onClose, onSuccess }) => {
  const { message } = App.useApp();
  const statusMutation = useUpdateAccountStatusMutation();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const targetOptions = useMemo(() => {
    if (!account) return [];
    return getAvailableTargetStatuses(account.status).map((s) => {
      const info = STATUS_LABEL_MAP[s];
      return {
        value: s,
        label: <Tag color={info?.color}>{info?.label ?? s}</Tag>,
      };
    });
  }, [account]);

  const currentInfo = account ? STATUS_LABEL_MAP[account.status] : null;

  return (
    <Modal
      title={`状态管理 — ${account?.partnerName ?? ''}`}
      open={open}
      onCancel={onClose}
      onOk={async () => {
        if (!account) return;
        try {
          const values = await form.validateFields();
          setConfirmLoading(true);
          await statusMutation.mutateAsync({
            accountId: account.id,
            status: values.status,
            reason: values.reason || undefined,
          });
          message.success('状态变更成功');
          onSuccess();
          onClose();
        } catch (error) {
          if (error && typeof error === 'object' && 'errorFields' in error) return;
          if (error instanceof Error) message.error(`状态变更失败: ${error.message}`);
        } finally {
          setConfirmLoading(false);
        }
      }}
      confirmLoading={confirmLoading}
      okText="确认变更"
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        {currentInfo && (
          <div className={styles.mb16}>
            当前状态：<Tag color={currentInfo.color}>{currentInfo.label}</Tag>
          </div>
        )}
        <Form.Item
          name="status"
          label="目标状态"
          rules={[{ required: true, message: '请选择目标状态' }]}
        >
          <Select placeholder="请选择目标状态" options={targetOptions} />
        </Form.Item>
        <Form.Item name="reason" label="变更原因">
          <Input.TextArea placeholder="可选，填写变更原因" rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default UpdateStatusModal;
