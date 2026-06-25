import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Space, Modal } from '@pane/web-core';
import { Form, InputNumber, Alert, Button, Input } from 'antd';
import { Result } from 'antd';
import React, { useState, useEffect } from 'react';

import {
  useObsoleteDetailMutation,
  type ObsoleteImpactSummary,
} from '../api/use-production-orders';

import styles from './ObsoleteDetailModal.module.css';



interface ObsoleteDetailModalProps {
  open: boolean;
  orderId: string;
  detailId: string;
  currentQuantity: number;
  skuName: string;
  onClose: () => void;
  onNavigateToDisposal?: () => void;
}

export function ObsoleteDetailModal({
  open,
  orderId,
  detailId,
  currentQuantity,
  skuName,
  onClose,
  onNavigateToDisposal,
}: ObsoleteDetailModalProps) {
  const [form] = Form.useForm();
  const [step, setStep] = useState<'confirm' | 'success'>('confirm');
  const [impactSummary, setImpactSummary] = useState<ObsoleteImpactSummary | null>(
    null,
  );

  const obsoleteMutation = useObsoleteDetailMutation();

  const [prevOpen, setPrevOpen] = useState(false);
  if (open && !prevOpen) {
    setPrevOpen(true);
    setStep('confirm');
    setImpactSummary(null);
  }
  if (!open && prevOpen) {
    setPrevOpen(false);
  }

  useEffect(() => {
    if (open) {
      form.setFieldsValue({ newQuantity: currentQuantity - 1 });
    }
  }, [open, currentQuantity, form]);

  const newQuantity = Form.useWatch('newQuantity', form) ?? currentQuantity;
  const obsoleteCount = currentQuantity - newQuantity;
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const result = await obsoleteMutation.mutateAsync({
        orderId,
        detailId,
        newQuantity: values.newQuantity,
        reason: values.reason,
      });
      setImpactSummary(result.impactSummary);
      setStep('success');
    } catch {
      // 错误已在 mutation 中处理
    }
  };

  const handleClose = () => {
    onClose();
    form.resetFields();
  };

  // 成功状态
  if (step === 'success' && impactSummary) {
    return (
      <Modal
        open={open}
        footer={null}
        onCancel={handleClose}
        width={480}
        closable={false}
        centered
      >
        <Result
          status="success"
          title={`成功作废 ${obsoleteCount} 件`}
          subTitle={skuName}
          extra={
            <Space orientation="vertical" className={styles.w100}>
              <Alert
                title={
                  <ul className={styles.styled}>
                    <li>已标记 {impactSummary.completed} 件成品为待处置</li>
                    <li>已标记 {impactSummary.inProgress} 件生产中为待处置</li>
                    <li>已标记 {impactSummary.pending} 件不再安排</li>
                  </ul>
                }
                type="info"
                showIcon
              />
              <Space className={styles.fullWidth}>
                {onNavigateToDisposal && (
                  <Button
                    type="primary"
                    onClick={() => {
                      handleClose();
                      onNavigateToDisposal();
                    }}
                  >
                    前往盘点处置
                  </Button>
                )}
                <Button onClick={handleClose}>留在本页</Button>
              </Space>
            </Space>
          }
        />
      </Modal>
    );
  }

  // 确认状态
  return (
    <Modal
      title={
        <span>
          <ExclamationCircleOutlined className={styles.colored} />
          确认作废
        </span>
      }
      open={open}
      onOk={handleSubmit}
      onCancel={handleClose}
      confirmLoading={obsoleteMutation.isPending}
      okText="确认作废"
      okButtonProps={{ danger: true }}
      width={520}
    >
      <Form form={form} layout="vertical">
        <Space className={styles.mb16}>
          <span>
            <strong>SKU:</strong> {skuName}
          </span>
        </Space>

        <Space size={16} className={styles.mb162}>
          <Form.Item label="当前数量" className={styles.mb0}>
            <InputNumber value={currentQuantity} disabled />
          </Form.Item>
          <Form.Item
            name="newQuantity"
            label="新数量"
            rules={[
              { required: true },
              { type: 'number', min: 0, message: '数量不能为负' },
              {
                type: 'number',
                max: currentQuantity - 1,
                message: '新数量必须小于当前数量',
              },
            ]}
            className={styles.mb0}
          >
            <InputNumber min={0} max={currentQuantity - 1} className={styles.w1002} />
          </Form.Item>
          <span className={styles.colored2}>
            -{obsoleteCount > 0 ? obsoleteCount : 0}
          </span>
        </Space>

        {obsoleteCount > 0 && (
          <>
            <Alert
              type="info"
              showIcon
              icon={<ExclamationCircleOutlined />}
              title={
                <div>
                  <div className={styles.mb8}>
                    <strong>📊 影响预估:</strong>
                  </div>
                  <div className={styles.text13}>
                    <div>已完成: - 件（这些成品将标记为待处置）</div>
                    <div>生产中: - 件（生产完成后需盘点）</div>
                    <div>待生产: - 件（将不再安排生产）</div>
                  </div>
                </div>
              }
              className={styles.mb16}
            />

            <Alert
              type="warning"
              title="⚠️ 注意: 处置方式将在生产完成后在盘点页面操作"
              className={styles.mb16}
            />
          </>
        )}

        <Form.Item name="reason" label="变更原因">
          <Input.TextArea
            rows={2}
            placeholder="请输入变更原因，如：客户退单"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
