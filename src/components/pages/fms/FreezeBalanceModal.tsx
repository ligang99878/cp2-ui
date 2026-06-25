import { UploadOutlined } from '@ant-design/icons';
import { useAuthStore } from '@pane/web-core';
import { Button, Col, Drawer, Form, Input, InputNumber, Row, Select, Upload, App } from 'antd';
import React, { useCallback, useMemo } from 'react';

import styles from './FreezeBalanceModal.module.css';

import type { PartnerAccount } from '@/hooks/useFinanceQueries';
import * as accountMock from '@/mocks/partner-account-mock';

interface FreezeBalanceModalProps {
  open: boolean;
  account: PartnerAccount | null;
  onClose: () => void;
  onSuccess: () => void;
}

/** 格式化金额 */
function fmt(amount: number | null | undefined): string {
  if (amount == null) return '¥0.00';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const FreezeBalanceModal: React.FC<FreezeBalanceModalProps> = ({
  open,
  account,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const user = useAuthStore((s) => s.user);

  /** 监听表单输入 */
  const watchedAmount = Form.useWatch('freezeAmount', form);
  const watchedType = Form.useWatch('operationType', form);

  /** 操作后可用余额预览 */
  const previewAvailable = useMemo(() => {
    if (!account || watchedAmount == null || !watchedType) return null;
    const currentAvailable = account.availableBalance ?? 0;
    if (watchedType === 'FREEZE') return currentAvailable - watchedAmount;
    return currentAvailable + watchedAmount;
  }, [account, watchedAmount, watchedType]);

  const handleSave = useCallback(() => {
    if (!account) return;
    form.validateFields().then((values) => {
      const amount = values.freezeAmount as number;
      const opType = values.operationType as string;
      const currentFrozen = account.frozenAmount ?? 0;
      const currentBalance = account.balance ?? 0;

      let newFrozen: number;
      if (opType === 'FREEZE') {
        newFrozen = currentFrozen + amount;
      } else {
        newFrozen = Math.max(0, currentFrozen - amount);
      }

      const newAvailable = currentBalance - newFrozen;

      accountMock.updateOne(account.id, {
        frozenAmount: newFrozen,
        availableBalance: newAvailable,
        updatedBy: user?.realName || user?.username || '系统',
      });

      message.success(opType === 'FREEZE' ? '冻结成功' : '解冻成功');
      form.resetFields();
      onClose();
      onSuccess();
    }).catch(() => { /* validation failed */ });
  }, [account, form, message, onClose, onSuccess, user]);

  const handleCancel = useCallback(() => {
    form.resetFields();
    onClose();
  }, [form, onClose]);

  return (
    <Drawer
      title={`冻结/解冻金额 — ${account?.partnerName ?? ''}`}
      open={open}
      onClose={handleCancel}
      size={520}
      destroyOnHidden
      styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column' } }}
      footer={
        <Row gutter={12}>
          <Col span={12}><Button block onClick={handleCancel}>取消</Button></Col>
          <Col span={12}><Button block type="primary" onClick={handleSave}>确定</Button></Col>
        </Row>
      }
    >
      <div className={styles.drawerBody}>
        <Form form={form} layout="vertical" preserve={false}>
          {/* 余额信息摘要 */}
          <div className={styles.infoRow}>
            <span className={styles.infoItem}>余额：{fmt(account?.balance)}</span>
            <span className={`${styles.infoItem} ${styles.frozenAmount}`}>
              已冻结额度：{fmt(account?.frozenAmount)}
            </span>
            <span className={`${styles.infoItem} ${styles.availableAmount}`}>
              当前可用余额：{fmt(account?.availableBalance)}
            </span>
          </div>

          {/* 操作类型 */}
          <Form.Item
            name="operationType"
            label="操作类型"
            rules={[{ required: true, message: '请选择操作类型' }]}
          >
            <Select
              placeholder="请选择"
              options={[
                { value: 'FREEZE', label: '冻结' },
                { value: 'UNFREEZE', label: '解冻' },
              ]}
            />
          </Form.Item>

          {/* 冻结金额 */}
          <Form.Item
            name="freezeAmount"
            label="冻结金额"
            rules={[{ required: true, message: '请输入金额' }]}
          >
            <InputNumber
              className={styles.w100}
              precision={2}
              min={0.01}
              prefix="¥"
              placeholder="请输入金额"
            />
          </Form.Item>

          {/* 操作后可用余额预览 */}
          <div className={styles.computedRow}>
            操作后可用余额：
            <span className={styles.computedVal}>
              {previewAvailable != null ? fmt(previewAvailable) : '—'}
            </span>
          </div>

          {/* 备注 */}
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} placeholder="可选，填写备注" maxLength={500} showCount />
          </Form.Item>

          {/* 附件 */}
          <Form.Item label="附件">
            <Upload beforeUpload={() => false} maxCount={5}>
              <Button icon={<UploadOutlined />}>上传附件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </div>
    </Drawer>
  );
};

export default FreezeBalanceModal;
