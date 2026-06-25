import { UploadOutlined } from '@ant-design/icons';
import { useAuthStore } from '@pane/web-core';
import { Button, Drawer, Form, Input, InputNumber, Select, Upload, App } from 'antd';
import { designTokens } from '@pane/web-core/styles/design-tokens';
import React, { useCallback, useMemo, useState } from 'react';

import styles from './AdjustBalanceModal.module.css';

import type { PartnerAccount } from '@/hooks/useFinanceQueries';
import * as accountMock from '@/mocks/partner-account-mock';

interface AdjustBalanceModalProps {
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

const TYPE_LABEL: Record<string, string> = { CREDIT: '信用金', SAVINGS: '储蓄金' };

const AdjustBalanceModal: React.FC<AdjustBalanceModalProps> = ({
  open,
  account,
  onClose,
  onSuccess,
}) => {
  const { message } = App.useApp();
  const user = useAuthStore((s) => s.user);
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const isCredit = account?.accountType === 'CREDIT';
  const typeLabel = TYPE_LABEL[account?.accountType ?? ''] ?? '';

  const handleSave = useCallback(async (values: Record<string, unknown>) => {
    if (!account) return false;
    try {
      let newBalance = account.balance;
      if (isCredit) {
        const newLimit = values.adjustedValue as number;
        const oldLimit = account.creditLimit ?? 0;
        newBalance = account.balance + (newLimit - oldLimit);
        accountMock.updateOne(account.id, {
          creditLimit: newLimit,
          balance: newBalance,
          availableBalance: newBalance - (account.frozenAmount ?? 0),
          updatedBy: user?.realName || user?.username || '系统',
        });
      } else {
        const adjustAmount = values.adjustAmount as number;
        const adjustType = values.adjustType as string;
        newBalance = adjustType === 'DEPOSIT'
          ? account.balance + adjustAmount
          : account.balance - adjustAmount;
        accountMock.updateOne(account.id, {
          balance: newBalance,
          availableBalance: newBalance - (account.frozenAmount ?? 0),
          updatedBy: user?.realName || user?.username || '系统',
        });
      }
      message.success('调整成功');
      onSuccess();
      return true;
    } catch (err: unknown) {
      const error = err as Error & { data?: { message?: string } };
      message.error(error.data?.message || error.message || '调整失败，请稍后重试');
      return false;
    }
  }, [account, isCredit, message, onSuccess, user]);

  return (
    <Drawer
      title={`调整账户 — ${account?.partnerName ?? ''}（${typeLabel}）`}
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
              const result = await handleSave(values);
              if (result !== false) onClose();
            } catch (err: unknown) {
              if (err && typeof err === 'object' && 'errorFields' in err) return;
            } finally {
              setConfirmLoading(false);
            }
          }}>保存</Button>
        </>
      }
    >
      <Form form={form} layout="vertical">
        {/* 当前信息摘要 */}
        <div className={styles.infoRow}>
          {isCredit && (
            <span className={styles.infoItem}>当前额度：{fmt(account?.creditLimit)}</span>
          )}
          <span className={styles.infoItem}>{isCredit ? '余额' : '当前余额'}：{fmt(account?.balance)}</span>
        </div>

        {/* ── 信用金：调整后额度 ── */}
        {isCredit && (
          <Form.Item name="adjustedValue" label="调整后额度" rules={[{ required: true, message: '请输入调整后额度' }]}>
            <InputNumber precision={2} prefix="¥" style={{ width: '100%' }} />
          </Form.Item>
        )}

        {/* ── 储蓄金：调整类型 + 调整金额 ── */}
        {!isCredit && (
          <>
            <Form.Item name="adjustType" label="调整类型" rules={[{ required: true, message: '请选择调整类型' }]}>
              <Select
                placeholder="请选择"
                options={[
                  { value: 'DEPOSIT', label: '充值' },
                  { value: 'WITHDRAW', label: '扣减' },
                ]}
              />
            </Form.Item>
            <Form.Item name="adjustAmount" label="调整金额" rules={[{ required: true, message: '请输入调整金额' }]}>
              <InputNumber precision={2} min={0.01} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
          </>
        )}

        {/* 调整后余额预览（响应字段变化） */}
        <Form.Item noStyle shouldUpdate={(prev, cur) => isCredit ? prev.adjustedValue !== cur.adjustedValue : prev.adjustAmount !== cur.adjustAmount || prev.adjustType !== cur.adjustType}>
          {({ getFieldsValue }) => {
            const deps = getFieldsValue();
            let adjustedBalance: number | null = null;
            if (account) {
              if (isCredit) {
                const v = deps.adjustedValue as number | undefined;
                if (v != null) adjustedBalance = account.balance + (v - (account.creditLimit ?? 0));
              } else {
                const amt = deps.adjustAmount as number | undefined;
                const typ = deps.adjustType as string | undefined;
                if (amt != null && typ) {
                  adjustedBalance = typ === 'DEPOSIT'
                    ? account.balance + amt
                    : account.balance - amt;
                }
              }
            }
            return (
              <div className={styles.computedRow}>
                调整后余额：
                <span className={styles.computedVal}>
                  {adjustedBalance != null ? fmt(adjustedBalance) : '—'}
                </span>
              </div>
            );
          }}
        </Form.Item>

        {/* 备注 */}
        <Form.Item name="remark" label="备注">
          <Input.TextArea placeholder="可选，填写备注" rows={3} maxLength={500} showCount />
        </Form.Item>

        {/* 附件 */}
        <div style={{ marginBottom: designTokens.spacing06 }}>
          <label style={{ display: 'block', marginBottom: designTokens.spacing03 }}>附件</label>
          <Upload beforeUpload={() => false} maxCount={5}>
            <Button icon={<UploadOutlined />}>上传附件</Button>
          </Upload>
        </div>
      </Form>
    </Drawer>
  );
};

export default AdjustBalanceModal;
