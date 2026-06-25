import { Form, Input, DatePicker, Row, Col } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import styles from './ShippingOrderHeaderForm.module.css';

interface ShippingOrderHeaderFormProps {
  form: FormInstance;
  readOnly?: boolean;
}

export default function ShippingOrderHeaderForm({
  form,
  readOnly = false,
}: ShippingOrderHeaderFormProps) {
  return (
    <Form form={form} layout="vertical" disabled={readOnly}>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="customerName" label="客户名称">
            <Input placeholder="输入客户名称" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="destination" label="目的地">
            <Input placeholder="输入目的地地址" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="estimatedArrival" label="预计到达">
            <DatePicker showTime className={styles.w100} placeholder="选择预计到达时间" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="vehicleNo" label="车牌号">
            <Input placeholder="输入车牌号" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="driverName" label="司机姓名">
            <Input placeholder="输入司机姓名" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="driverPhone" label="司机电话">
            <Input placeholder="输入司机电话" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="carrierName" label="承运商">
            <Input placeholder="输入承运商名称" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="sealNo" label="封签号">
            <Input placeholder="输入封签号" />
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
