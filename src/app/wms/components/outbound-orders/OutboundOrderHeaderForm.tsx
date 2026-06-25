import { Form, Select, DatePicker, Input, Row, Col } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import StorageLocationSelect from '../StorageLocationSelect';

import styles from './OutboundOrderHeaderForm.module.css';

const outboundTypeOptions = [
  { label: '销售发货', value: 'delivery' },
  { label: '生产领料', value: 'production_issue' },
  { label: '外协发料', value: 'outsourcing_shipment' },
  { label: '采购退货', value: 'return_out' },
  { label: '报废出库', value: 'scrap' },
  { label: '质检出库', value: 'quality_out' },
  { label: '盘亏出库', value: 'count_loss' },
  { label: '其他出库', value: 'other_out' },
];

interface OutboundOrderHeaderFormProps {
  form: FormInstance;
  readOnly?: boolean;
}

export default function OutboundOrderHeaderForm({
  form,
  readOnly = false,
}: OutboundOrderHeaderFormProps) {
  return (
    <Form form={form} layout="vertical" disabled={readOnly}>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item
            name="outboundType"
            label="出库类型"
            rules={[{ required: true, message: '请选择出库类型' }]}
          >
            <Select
              placeholder="选择出库类型"
              options={outboundTypeOptions}
            />
          </Form.Item>
        </Col>
        <Col span={8}>
          <StorageLocationSelect name="warehouseId" label="出库仓库" />
        </Col>
        <Col span={8}>
          <Form.Item
            name="outboundDate"
            label="出库日期"
            rules={[{ required: true, message: '请选择出库日期' }]}
          >
            <DatePicker className={styles.w100} />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="customerName" label="客户名称">
            <Input placeholder="输入客户名称" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="referenceCode" label="来源单号">
            <Input placeholder="关联的来源单据编号" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="deliveryAddress" label="发货地址">
            <Input placeholder="输入发货地址" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={24}>
          <Form.Item name="remarks" label="备注">
            <Input.TextArea rows={2} placeholder="备注信息" />
          </Form.Item>
        </Col>
      </Row>
    </Form>
  );
}
