/**
 * NewOrderHeader — 订单头表单区域（紧凑单行内联布局）
 *
 * 所有字段紧凑排列在一行（flex-wrap），无独立 label（标签），
 * 通过 Tooltip（悬浮提示）承载字段名称。备注为单行 Input。
 * 参照 CreateOrderPage 的 OrderHeader 紧凑风格。
 */
import { DatePicker, Form, Input, InputNumber, Select, Tooltip } from 'antd';
import type { FormInstance } from 'antd';
import { designTokens } from '@pane/web-core';
import type { FC } from 'react';
import { useEffect } from 'react';

import type { TmdmPartnerOption, TmdmBrandOption } from '@/services/tmdm';

interface Props {
  formRef: React.RefObject<FormInstance | null>;
  partners: TmdmPartnerOption[];
  brands: TmdmBrandOption[];
  orderTypeOptions: Array<{ value: string; label: string }>;
  onPartnerChange: (partnerId: string) => void;
  onValuesChange?: (changedValues: Record<string, unknown>, allValues: Record<string, unknown>) => void;
}

const DELIVERY_OPTIONS = [
  { value: 'DELIVERY', label: '配送' },
  { value: 'SELF_PICKUP', label: '自提' },
];

const PRICE_STD_OPTIONS = [
  { value: 'TAX_INCLUDED', label: '含税' },
  { value: 'TAX_EXCLUDED', label: '不含税' },
];

const NewOrderHeader: FC<Props> = ({
  formRef,
  partners,
  brands,
  orderTypeOptions,
  onPartnerChange,
  onValuesChange,
}) => {
  const [form] = Form.useForm();

  // 将 form（表单）实例暴露给父组件
  useEffect(() => {
    if (formRef && 'current' in formRef) {
      (formRef as React.MutableRefObject<FormInstance | null>).current = form;
    }
  }, [form, formRef]);

  const handleValuesChange = (changedValues: Record<string, unknown>, allValues: Record<string, unknown>) => {
    // 业务伙伴选择联动
    if ('partnerId' in changedValues) {
      const val = changedValues.partnerId as string;
      onPartnerChange(val);
      // 清空品牌（伙伴变更时品牌列表切换）
      form.setFieldsValue({ partnerBrandId: undefined });
    }
    // 品牌选择时回填品牌名称到隐藏字段
    if ('partnerBrandId' in changedValues) {
      const brandOpt = brands.find((b) => b.value === changedValues.partnerBrandId);
      form.setFieldsValue({ partnerBrandName: brandOpt?.label ?? '' });
    }
    onValuesChange?.(changedValues, allValues);
  };

  return (
    <div
      style={{
        padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
        borderBottom: `1px solid ${designTokens.borderDefault ?? '#e5e6eb'}`,
      }}
    >
      <Form
        form={form}
        layout="inline"
        initialValues={{
          deliveryMethod: 'DELIVERY',
          orderType: 'home',
          priceExecStd: 'TAX_EXCLUDED',
          taxRate: 13,
          minMeasureUnit: 0.3,
        }}
        onValuesChange={handleValuesChange}
        style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
      >
        {/* 业务伙伴 */}
        <Tooltip title="业务伙伴">
          <Form.Item name="partnerId" style={{ marginBottom: 0 }}>
            <Select
              style={{ width: 150 }}
              placeholder="业务伙伴"
              showSearch
              optionFilterProp="label"
              allowClear
              options={partners.map((p) => ({ value: p.value, label: p.label }))}
            />
          </Form.Item>
        </Tooltip>

        {/* 品牌 */}
        <Tooltip title="品牌">
          <Form.Item name="partnerBrandId" style={{ marginBottom: 0 }}>
            <Select
              style={{ width: 130 }}
              placeholder="品牌"
              showSearch
              optionFilterProp="label"
              allowClear
              options={brands.map((b) => ({ value: b.value, label: b.label }))}
            />
          </Form.Item>
        </Tooltip>

        {/* 配送方式 */}
        <Tooltip title="配送方式">
          <Form.Item name="deliveryMethod" style={{ marginBottom: 0 }}>
            <Select style={{ width: 90 }} options={DELIVERY_OPTIONS} />
          </Form.Item>
        </Tooltip>

        {/* 订单类型 */}
        <Tooltip title="订单类型">
          <Form.Item name="orderType" style={{ marginBottom: 0 }}>
            <Select style={{ width: 100 }} placeholder="订单类型" options={orderTypeOptions} />
          </Form.Item>
        </Tooltip>

        {/* 交期 */}
        <Tooltip title="交期">
          <Form.Item name="deliveryDate" style={{ marginBottom: 0 }}>
            <DatePicker style={{ width: 130 }} placeholder="交期" />
          </Form.Item>
        </Tooltip>

        {/* 价格标准 */}
        <Tooltip title="价格标准">
          <Form.Item name="priceExecStd" style={{ marginBottom: 0 }}>
            <Select style={{ width: 90 }} options={PRICE_STD_OPTIONS} />
          </Form.Item>
        </Tooltip>

        {/* 税率 */}
        <Tooltip title="税率(%)">
          <Form.Item name="taxRate" style={{ marginBottom: 0 }}>
            <InputNumber style={{ width: 80 }} min={0} max={100} placeholder="税率" suffix="%" />
          </Form.Item>
        </Tooltip>

        {/* 最小计价 */}
        <Tooltip title="最小计价(m²)">
          <Form.Item name="minMeasureUnit" style={{ marginBottom: 0 }}>
            <InputNumber style={{ width: 90 }} min={0} step={0.1} placeholder="最小计价" />
          </Form.Item>
        </Tooltip>

        {/* 备注（单行） */}
        <Form.Item name="remark" style={{ marginBottom: 0, flex: 1, minWidth: 120 }}>
          <Input placeholder="备注（选填）" />
        </Form.Item>

        {/* 隐藏字段：伙伴名称、品牌名称（随联动回填，提交时读取） */}
        <Form.Item name="partnerName" hidden><Input /></Form.Item>
        <Form.Item name="partnerBrandName" hidden><Input /></Form.Item>
      </Form>
    </div>
  );
};

export default NewOrderHeader;
