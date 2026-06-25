import { SearchOutlined } from '@ant-design/icons';

import { Modal } from '@pane/web-core';
import { InputNumber, Input, Statistic, Select, App } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './PaymentModal.module.css';
import {
  useCreatePaymentMutation,
  usePartnerLookupQuery,
  type OutsourceOrder,
} from './api/use-outsource-orders';
import { designTokens } from '@pane/web-core';


interface PaymentModalProps {
  open: boolean;
  orderId: string | undefined;
  order: OutsourceOrder | undefined;
  onClose: () => void;
}

const PAYMENT_TYPE_OPTIONS = [
  { label: '进度款', value: 'PROGRESS' },
  { label: '定金', value: 'DEPOSIT' },
  { label: '物流费', value: 'LOGISTICS' },
  { label: '退款', value: 'REFUND' },
];

 
export default function PaymentModal({ open, orderId, order, onClose }: PaymentModalProps) {
  const { message } = App.useApp();
  const createPayment = useCreatePaymentMutation();

  const [amount, setAmount] = useState<number | null>(null);
  const [remark, setRemark] = useState('');
  const [paymentType, setPaymentType] = useState<'DEPOSIT' | 'PROGRESS' | 'LOGISTICS' | 'REFUND'>('PROGRESS');
  const [partnerId, setPartnerId] = useState<string | undefined>(undefined);
  const [partnerName, setPartnerName] = useState<string>('');
  const [partnerKeyword, setPartnerKeyword] = useState('');

  const { data: partnerResults = [], isLoading: partnerLoading } = usePartnerLookupQuery(partnerKeyword, 'OUTSOURCE,CARRIER');

  // Render-phase state adjustment
  const [prevOpenOrderId, setPrevOpenOrderId] = useState<string>('');
  const openOrderId = open && order ? order.id : '';
  if (openOrderId && openOrderId !== prevOpenOrderId) {
    setPrevOpenOrderId(openOrderId);
    setPartnerId(order!.partnerId);
    setPartnerName(order!.partnerName);
  }
  if (!openOrderId && prevOpenOrderId) {
    setPrevOpenOrderId('');
  }

  const partnerOptions = useMemo(() => {
    const searchOpts = partnerResults.map((p: Record<string, unknown>) => ({
      label: (p.name as string) || (p.id as string),
      value: p.id as string,
    }));
    if (partnerId && !searchOpts.some((o) => o.value === partnerId)) {
      return [{ label: partnerName || partnerId, value: partnerId }, ...searchOpts];
    }
    return searchOpts;
  }, [partnerResults, partnerId, partnerName]);

  const isRefund = paymentType === 'REFUND';

  const paidTotal = useMemo(() => {
    if (!order) return 0;
    const paid = Number(order.paidDeposit) + Number(order.paidProgress) + Number(order.paidLogistics);
    const refunded = Number((order as { refundedAmount?: number | string }).refundedAmount) || 0;
    return paid - refunded;
  }, [order]);

  // 计算当前类型允许的最大金额
  const maxAmount = useMemo(() => {
    if (!order) return 0;
    if (isRefund) {
      // 退款上限 = 已付净额
      return paidTotal;
    }
    // 正常入账上限 = 待付余额
    const pending = Number(order.pendingAmount) || 0;
    return pending > 0 ? pending : 0;
  }, [order, isRefund, paidTotal]);

  const handleSubmit = useCallback(async () => {
    if (!orderId || !amount || amount <= 0) {
      message.warning(isRefund ? '请输入有效的退款金额' : '请输入有效的入账金额');
      return;
    }
    if (amount > maxAmount) {
      message.warning(
        isRefund
          ? `退款金额不得超过已付净额 ¥${maxAmount.toFixed(2)}`
          : `入账金额不得超过待付余额 ¥${maxAmount.toFixed(2)}`,
      );
      return;
    }

    try {
      await createPayment.mutateAsync({
        id: orderId,
        amount,
        paymentType,
        partnerId: partnerId || undefined,
        partnerName: partnerName || undefined,
        remark: remark.trim() || undefined,
      });
      message.success(isRefund ? `退款成功，金额 ¥${amount.toFixed(2)}` : `入账成功，金额 ¥${amount.toFixed(2)}`);
      setAmount(null);
      setRemark('');
      setPaymentType('PROGRESS');
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; data?: { message?: string } };
      message.error(e?.response?.data?.message || e?.data?.message || (isRefund ? '退款失败' : '入账失败'));
    }
  }, [orderId, amount, paymentType, partnerId, partnerName, remark, createPayment, onClose, isRefund, maxAmount, message]);

  const handleCancel = useCallback(() => {
    setAmount(null);
    setRemark('');
    setPaymentType('PROGRESS');
    setPartnerKeyword('');
    onClose();
  }, [onClose]);

  return (
    <Modal
      title={`${isRefund ? '退款' : '入账'} - ${order?.outsourceNo ?? ''}`}
      open={open}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={createPayment.isPending}
      okText={isRefund ? '确认退款' : '确认入账'}
      okButtonProps={{ disabled: !amount || amount <= 0 || amount > maxAmount || (!isRefund && maxAmount <= 0) }}
      width={560}
      destroyOnHidden
    >
      <div className={styles.flexRow}>
        <Statistic
          title="成交金额"
          value={order ? Number(order.dealAmount) : 0}
          precision={2}
          prefix="¥"
        />
        <Statistic
          title="已付净额"
          value={paidTotal}
          precision={2}
          prefix="¥"
          styles={{ content: { color: designTokens.blue60 } }}
        />
        <Statistic
          title="待付余额"
          value={order ? Number(order.pendingAmount) : 0}
          precision={2}
          prefix="¥"
          styles={{ content: { color: Number(order?.pendingAmount ?? 0) > 0 ? designTokens.supportWarning : designTokens.supportSuccess } }}
        />
      </div>

      <div className={styles.mb16}>
        <div className={styles.weight500}>合作伙伴</div>
        <Select
          placeholder="搜索合作伙伴..."
          suffix={<SearchOutlined />}
          className={styles.w100}
          showSearch={{ filterOption: false, onSearch: (v) => setPartnerKeyword(v || '') }}
          value={partnerId || undefined}
          onChange={(val, opt) => {
            if (val) {
              setPartnerId(val);
              setPartnerName((opt as { label?: string })?.label ?? '');
            }
          }}
          loading={partnerLoading}
          notFoundContent={partnerLoading ? '搜索中...' : '无匹配结果'}
          options={partnerOptions}
        />
      </div>

      <div className={styles.mb16}>
        <div className={styles.weight500}>入账类型</div>
        <Select
          value={paymentType}
          onChange={(val) => setPaymentType(val)}
          className={styles.w100}
          options={PAYMENT_TYPE_OPTIONS}
        />
      </div>

      <div className={styles.mb16}>
        <div className={styles.weight500}>{isRefund ? '退款金额' : '入账金额'}</div>
        <InputNumber
          className={styles.w100}
          min={0.01}
          max={maxAmount > 0 ? maxAmount : undefined}
          precision={2}
          prefix="¥"
          placeholder={isRefund ? '请输入退款金额' : '请输入入账金额'}
          value={amount}
          onChange={(v) => setAmount(v)}
        />
        {maxAmount > 0 && (
          <div className={styles.colored}>
            {isRefund ? `最多可退 ¥${maxAmount.toFixed(2)}` : `最多可付 ¥${maxAmount.toFixed(2)}`}
          </div>
        )}
        {maxAmount <= 0 && !isRefund && (
          <div className={styles.colored2}>
            该委外单已全额付清
          </div>
        )}
      </div>

      <div className={styles.mb36}>
        <div className={styles.weight500}>备注</div>
        <Input.TextArea
          rows={2}
          maxLength={500}
          showCount
          placeholder="可选填备注信息..."
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
        />
      </div>
    </Modal>
  );
}
