import { Form, Select, DatePicker, Input, Row, Col } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import StorageLocationSelect from '../StorageLocationSelect';

import styles from './InboundOrderHeaderForm.module.css';

const inboundTypeOptions = [
  { label: '采购入库', value: 'purchase_in' },
  { label: '生产入库', value: 'production_in' },
  { label: '退货入库', value: 'return_in' },
  { label: '外协入库', value: 'outsourcing_in' },
  { label: '退料入库', value: 'material_return_in' },
  { label: '盘盈入库', value: 'surplus_in' },
  { label: '其他入库', value: 'other_in' },
];

interface InboundOrderHeaderFormProps {
  form: FormInstance;
  readOnly?: boolean;
}

export default function InboundOrderHeaderForm({
  form,
  readOnly = false,
}: InboundOrderHeaderFormProps) {
  return (
    <Form form={form} layout="vertical" disabled={readOnly}>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item
            name="inboundType"
            label="入库类型"
            rules={[{ required: true, message: '请选择入库类型' }]}
          >
            <Select
              placeholder="选择入库类型"
              options={inboundTypeOptions}
            />
          </Form.Item>
        </Col>
        <Col span={8}>
          <StorageLocationSelect name="warehouseId" label="目标仓库" />
        </Col>
        <Col span={8}>
          <Form.Item
            name="inboundDate"
            label="入库日期"
            rules={[{ required: true, message: '请选择入库日期' }]}
          >
            <DatePicker className={styles.w100} />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="supplierName" label="供应商名称">
            <Input placeholder="输入供应商名称" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="referenceCode" label="来源单号">
            <Input placeholder="关联的来源单据编号" />
          </Form.Item>
        </Col>
        <Col span={8} />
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
