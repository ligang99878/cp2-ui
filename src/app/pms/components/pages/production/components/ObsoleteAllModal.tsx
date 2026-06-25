import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Space, Modal, AgGridCrudPage } from '@pane/web-core';
import { Form, Alert, Button, Input } from 'antd';
import type { ColDef } from '@pane/web-core';
import { Result } from 'antd';
import React, { useState, useEffect } from 'react';

import { useObsoleteAllMutation, type ObsoleteAllResult } from '../api/use-production-orders';
import { type ProductionOrder } from '../api/use-production-orders';

import styles from './ObsoleteAllModal.module.css';


interface ObsoleteAllModalProps {
  open: boolean;
  order: ProductionOrder | null;
  onClose: () => void;
  onSuccess?: () => void;
  onNavigateToDisposal?: () => void;
}

export function ObsoleteAllModal({
  open,
  order,
  onClose,
  onSuccess,
  onNavigateToDisposal,
}: ObsoleteAllModalProps) {
  const [form] = Form.useForm();
  const [step, setStep] = useState<'confirm' | 'success'>('confirm');
  const [result, setResult] = useState<ObsoleteAllResult | null>(null);

  const obsoleteAllMutation = useObsoleteAllMutation();

  const [prevOpen, setPrevOpen] = useState(false);
  if (open && !prevOpen) {
    setPrevOpen(true);
    setStep('confirm');
    setResult(null);
  }
  if (!open && prevOpen) {
    setPrevOpen(false);
  }

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (!order) return;

      const res = await obsoleteAllMutation.mutateAsync({
        orderId: order.id,
        reason: values.reason,
      });

      setResult(res);
      setStep('success');
      onSuccess?.();
    } catch {
      // 错误已在 mutation 中处理
    }
  };

  const handleClose = () => {
    onClose();
    form.resetFields();
  };

  if (!order) return null;

  const details = order.details ?? [];

  // 计算汇总数据
  const summaryData = details.map((detail) => {
    // 这里简化处理，实际应该从 API 获取影响预估
    return {
      key: detail.id,
      skuName: detail.skuName,
      quantity: detail.quantity,
      completed: 0, // 需要从片子记录计算
      inProgress: 0,
      pending: detail.quantity,
    };
  });

  const totalQty = summaryData.reduce((sum, d) => sum + d.quantity, 0);

  const columns: ColDef<(typeof summaryData)[number]>[] = [
    {
      headerName: 'SKU',
      field: 'skuName',
    },
    {
      headerName: '数量',
      field: 'quantity',
      width: 100,
    },
  ];

  // 成功状态
  if (step === 'success' && result) {
    return (
      <Modal
        open={open}
        footer={null}
        onCancel={handleClose}
        width={520}
        closable={false}
        centered
      >
        <Result
          status="success"
          title={`成功作废 ${result.impactSummary.totalObsolete} 件`}
          subTitle={order.productionNo}
          extra={
            <Space orientation="vertical" className={styles.w100}>
              <Alert
                title={
                  <span>
                    共 <strong>{details.length}</strong> 个 SKU 的片子已标记为待处置
                  </span>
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
        <span className={styles.support_error}>
          <ExclamationCircleOutlined className={styles.mr8} />
          确认整单作废
        </span>
      }
      open={open}
      onOk={handleSubmit}
      onCancel={handleClose}
      confirmLoading={obsoleteAllMutation.isPending}
      okText="确认整单作废"
      okButtonProps={{ danger: true }}
      width={640}
    >
      <Form form={form} layout="vertical">
        <Alert
          type="error"
          title="⚠️ 警告: 此操作将作废整个生产单!"
          className={styles.mb16}
        />

        <Space orientation="vertical" className={styles.w100} size={8}>
          <div>
            <strong>生产单:</strong> {order.productionNo}
          </div>
          {order.customerName && (
            <div>
              <strong>客户:</strong> {order.customerName}
            </div>
          )}
          <div>
            <strong>创建日期:</strong>{' '}
            {new Date(order.createdAt).toLocaleDateString()}
          </div>
        </Space>

        <div className={styles.styled} />

        <Alert
          type="info"
          title={
            <span>
              共 <strong>{details.length}</strong> 个 SKU，{' '}
              <strong>{totalQty}</strong> 件片子将标记为待处置
            </span>
          }
          className={styles.mb16}
        />

        <AgGridCrudPage
          rowData={summaryData}
          columnDefs={columns}
          getRowId={(params) => String(params.data?.key)}
          autoHeight
          showToolbar={false}
          enableRowSelection={false}
          wrapperClassName={styles.mb16}
          pinnedBottomRowData={[
            {
              key: '__total__',
              skuName: '合计',
              quantity: totalQty,
              completed: 0,
              inProgress: 0,
              pending: totalQty,
            },
          ]}
        />

        <Alert
          type="warning"
          title="⚠️ 注意: 处置方式将在生产完成后在盘点页面操作"
          className={styles.mb16}
        />

        <Form.Item
          name="reason"
          label="变更原因"
          rules={[{ required: true, message: '请输入变更原因' }]}
        >
          <Input.TextArea
            rows={2}
            placeholder="请输入变更原因，如：客户整单取消"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
