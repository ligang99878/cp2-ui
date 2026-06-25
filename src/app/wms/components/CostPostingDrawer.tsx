import { DollarOutlined } from '@ant-design/icons';
import { Space, useSiteConfig } from '@pane/web-core';
import { SHIPPING_COST_RECORD_META } from '@pane-wms/shared';
import { Drawer, Form, Input, InputNumber, Select, Button, App, Descriptions } from 'antd';
import React, { useEffect, useMemo } from 'react';

import styles from './CostPostingDrawer.module.css';

export interface CostPostingContext {
  sourceType: 'packaging' | 'logistics' | 'claim' | 'delivery';
  packagingOrderId?: string;
  shippingOrderId?: string;
  damageClaimId?: string;
  /** 显示在来源信息区域的单号 */
  sourceLabel?: string;
  /** 建议的费用分类 */
  suggestedCategory?: string;
  /** 建议的金额 */
  suggestedAmount?: number;
  /** 建议的费目名称 */
  suggestedCostItemName?: string;
}

interface CostPostingDrawerProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  context: CostPostingContext;
}

const SOURCE_TYPE_LABELS: Record<string, string> = {
  packaging: '包装费',
  logistics: '物流费',
  delivery: '配送费',
  claim: '索赔费',
};

const CATEGORY_OPTIONS: Record<string, { label: string; value: string }[]> = {
  packaging: [
    { label: '包装材料', value: 'packaging_material' },
    { label: '包装人工', value: 'packaging_labor' },
    { label: '包装设备', value: 'packaging_equipment' },
    { label: '包装制费', value: 'packaging_overhead' },
  ],
  logistics: [
    { label: '运费', value: 'freight' },
    { label: '保险', value: 'insurance' },
    { label: '附加费', value: 'surcharge' },
  ],
  delivery: [
    { label: '运费', value: 'freight' },
    { label: '保险', value: 'insurance' },
    { label: '附加费', value: 'surcharge' },
  ],
  claim: [{ label: '索赔赔偿', value: 'claim_compensation' }],
};

export default function CostPostingDrawer({
  open,
  onClose,
  onSuccess,
  context,
}: CostPostingDrawerProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = React.useState(false);

  const categoryOptions = useMemo(
    () => CATEGORY_OPTIONS[context.sourceType] || [],
    [context.sourceType],
  );

  // 当抽屉打开时重置并预填表单
  useEffect(() => {
    if (open) {
      form.resetFields();
      const initialValues: Record<string, unknown> = {
        currency: 'CNY',
      };
      if (context.suggestedCategory) {
        initialValues.costCategory = context.suggestedCategory;
      } else if (categoryOptions.length === 1) {
        initialValues.costCategory = categoryOptions[0]?.value;
      }
      if (context.suggestedAmount) {
        initialValues.amount = context.suggestedAmount;
      }
      if (context.suggestedCostItemName) {
        initialValues.costItemName = context.suggestedCostItemName;
      }
      form.setFieldsValue(initialValues);
    }
  }, [open, context, categoryOptions, form]);

  // 数量 x 单价 自动算金额
  const handleCalcChange = () => {
    const quantity = form.getFieldValue('quantity');
    const unitPrice = form.getFieldValue('unitPrice');
    if (quantity && unitPrice) {
      form.setFieldValue('amount', Math.round(quantity * unitPrice * 100) / 100);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const payload = {
        sourceType: context.sourceType,
        packagingOrderId: context.packagingOrderId,
        shippingOrderId: context.shippingOrderId,
        damageClaimId: context.damageClaimId,
        costCategory: values.costCategory,
        costItemName: values.costItemName,
        quantity: values.quantity,
        unit: values.unit,
        unitPrice: values.unitPrice,
        amount: values.amount,
        currency: values.currency || 'CNY',
        remarks: values.remarks,
      };

      await apiClient.post(SHIPPING_COST_RECORD_META.apiEndpoint, payload);
      message.success('费用入账成功');
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        // form validation error, do nothing
        return;
      }
      message.error('入账失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      title={
        <Space>
          <DollarOutlined />
          费用入账
        </Space>
      }
      size={620}
      open={open}
      onClose={onClose}
      destroyOnHidden
      footer={
        <div className={styles.flexJustify}>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={submitting} onClick={handleSubmit}>
            确认入账
          </Button>
        </div>
      }
    >
      {/* 来源信息（只读） */}
      <Descriptions
        size="small"
        column={2}
        className={styles.mb24}
      >
        <Descriptions.Item label="来源类型">
          {SOURCE_TYPE_LABELS[context.sourceType] || context.sourceType}
        </Descriptions.Item>
        {context.sourceLabel && (
          <Descriptions.Item label="关联单号">{context.sourceLabel}</Descriptions.Item>
        )}
      </Descriptions>

      {/* 费用表单 */}
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item
          name="costCategory"
          label="费用分类"
          rules={[{ required: true, message: '请选择费用分类' }]}
        >
          <Select
            placeholder="请选择"
            options={categoryOptions}
            disabled={categoryOptions.length === 1}
          />
        </Form.Item>

        <Form.Item
          name="costItemName"
          label="费目名称"
          rules={[{ required: true, message: '请输入费目名称' }]}
        >
          <Input placeholder="如：整车运费（深圳南山）" maxLength={200} />
        </Form.Item>

        <Form.Item label="计算明细" className={styles.mb0}>
          <Space.Compact className={styles.w100}>
            <Form.Item name="quantity" noStyle>
              <InputNumber
                placeholder="数量"
                min={0}
                className={styles.w30}
                onChange={handleCalcChange}
              />
            </Form.Item>
            <Form.Item name="unit" noStyle>
              <Input placeholder="单位" className={styles.w25} />
            </Form.Item>
            <Form.Item name="unitPrice" noStyle>
              <InputNumber
                placeholder="单价"
                min={0}
                className={styles.w45}
                 
                prefix="@"
                onChange={handleCalcChange}
              />
            </Form.Item>
          </Space.Compact>
        </Form.Item>

        <Form.Item
          name="amount"
          label="金额"
          rules={[{ required: true, message: '请输入金额' }]}
          className={styles.mt16}
        >
          <InputNumber
            placeholder="0.00"
            min={0}
            precision={2}
            className={styles.w100}
             
            suffix={
              <Form.Item name="currency" noStyle>
                <Select className={styles.w70} options={[{ label: 'CNY', value: 'CNY' }]} />
              </Form.Item>
            }
          />
        </Form.Item>

        <Form.Item name="remarks" label="备注">
          <Input.TextArea rows={3} placeholder="可选备注信息" maxLength={500} />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
