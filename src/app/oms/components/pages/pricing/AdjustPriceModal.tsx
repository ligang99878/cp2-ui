import { Modal, Space, PaneCard } from '@pane/web-core';
import { Form, InputNumber, Select, DatePicker, Input, App } from 'antd';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';

import styles from './AdjustPriceModal.module.css';

import { adjustStandardPrice } from '@/app/oms/services/pricing-api';

// ── Props 接口（Component Props Interface） ──────────────────────────

/** 当前价格信息（Current Price Info） */
interface CurrentPriceInfo {
  targetType: string;
  targetId: string;
  targetCode: string;
  targetName?: string;
  unitPrice: number;
  version: number;
  pricingMethod: string;
  unit: string;
  effectiveFrom: string;
}

/** 调价弹窗属性（Adjust Price Modal Props） */
export interface AdjustPriceModalProps {
  /** 弹窗是否打开（modal open state） */
  open: boolean;
  /** 关闭回调（close callback） */
  onClose: () => void;
  /** 调价成功回调（success callback） */
  onSuccess: () => void;
  /** 当前价格信息（current price info） */
  currentPrice: CurrentPriceInfo | null;
}

// ── 计费方式选项（Pricing Method Options） ───────────────────────────

const PRICING_METHOD_OPTIONS = [
  { value: 'PER_UNIT', label: '按件（PER_UNIT）' },
  { value: 'PER_AREA', label: '按面积（PER_AREA）' },
  { value: 'PER_WEIGHT', label: '按重量（PER_WEIGHT）' },
  { value: 'PER_HOUR', label: '按工时（PER_HOUR）' },
  { value: 'PER_QUANTITY', label: '按数量（PER_QUANTITY）' },
];

// ── 调价表单值（Adjust Form Values） ────────────────────────────────

interface AdjustFormValues {
  newUnitPrice: number;
  pricingMethod: string;
  effectiveFrom: dayjs.Dayjs;
  reason?: string;
}

// ── 主组件（Main Component） ────────────────────────────────────────

/**
 * 调价弹窗组件（Adjust Price Modal）
 *
 * 用于对标准价格进行版本化调价操作，创建新版本价格记录。
 */
export default function AdjustPriceModal({
  open,
  onClose,
  onSuccess,
  currentPrice,
}: AdjustPriceModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<AdjustFormValues>();
  const [loading, setLoading] = useState(false);

  // 弹窗打开时初始化表单默认值（Initialize form defaults when modal opens）
  useEffect(() => {
    if (open && currentPrice) {
      form.setFieldsValue({
        pricingMethod: currentPrice.pricingMethod,
        effectiveFrom: dayjs().add(1, 'day'),
      });
    }
  }, [open, currentPrice, form]);

  /** 提交调价（Submit price adjustment） */
  const handleSubmit = async () => {
    if (!currentPrice) return;

    try {
      const values = await form.validateFields();
      setLoading(true);

      await adjustStandardPrice({
        targetType: currentPrice.targetType,
        targetId: currentPrice.targetId,
        targetCode: currentPrice.targetCode,
        targetName: currentPrice.targetName,
        newUnitPrice: values.newUnitPrice,
        pricingMethod: values.pricingMethod,
        unit: currentPrice.unit,
        effectiveFrom: values.effectiveFrom.format('YYYY-MM-DD'),
        reason: values.reason || undefined,
      });

      message.success('调价成功');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      // 表单校验失败时不提示（do not show message when form validation fails）
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errorMsg = err instanceof Error ? err.message : '调价失败，请稍后重试';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /** 弹窗标题（Modal title） */
  const modalTitle = currentPrice
    ? `调整标准价 — ${currentPrice.targetName || currentPrice.targetCode}`
    : '调整标准价';

  return (
    <Modal
      title={modalTitle}
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      okText="确认调价"
      cancelText="取消"
      confirmLoading={loading}
      width={520}
      destroyOnHidden
    >
      {currentPrice && (
        <PaneCard
          size="small"
          title="当前价格（只读参考）"
          className={styles.currentPriceCard}
        >
          <p className={styles.currentPriceText}>
            当前单价：¥{currentPrice.unitPrice.toFixed(2)}
          </p>
          <p className={styles.currentPriceText}>
            当前版本：v{currentPrice.version}
          </p>
          <p className={styles.currentPriceText}>
            当前生效：{currentPrice.effectiveFrom}
          </p>
        </PaneCard>
      )}

      <Form form={form} layout="vertical">
        <Form.Item
          name="newUnitPrice"
          label="新单价"
          rules={[{ required: true, message: '请输入新单价' }]}
        >
          <Space.Compact className={styles.fullWidth}>
            <InputNumber
              min={0}
              precision={4}
              placeholder="请输入新单价"
              className={styles.priceInput}
            />
            <Input placeholder="元" disabled className={styles.unitSuffix} />
          </Space.Compact>
        </Form.Item>

        <Form.Item
          name="pricingMethod"
          label="计费方式"
          rules={[{ required: true, message: '请选择计费方式' }]}
        >
          <Select options={PRICING_METHOD_OPTIONS} placeholder="请选择计费方式" />
        </Form.Item>

        <Form.Item
          name="effectiveFrom"
          label="生效日期"
          rules={[{ required: true, message: '请选择生效日期' }]}
        >
          <DatePicker className={styles.fullWidth} placeholder="请选择生效日期" />
        </Form.Item>

        <Form.Item name="reason" label="调价原因">
          <Input.TextArea rows={2} placeholder="如：原材料涨价" maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
