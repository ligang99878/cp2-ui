import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Space, Modal, AgGridCrudPage } from '@pane/web-core';
import { Form, InputNumber, Alert, Button, Input } from 'antd';
import { Result } from 'antd';
import React, { useState } from 'react';

import {
  useObsoleteDetailBatchMutation,
  type ProductionOrderDetail,
} from '../api/use-production-orders';

import styles from './ObsoleteBatchModal.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';



interface ObsoleteBatchModalProps {
  open: boolean;
  orderId: string;
  selectedDetails: ProductionOrderDetail[];
  onClose: () => void;
  onNavigateToDisposal?: () => void;
}

interface BatchItem {
  detailId: string;
  skuName: string;
  currentQuantity: number;
  newQuantity: number;
  obsoleteCount: number;
}

export function ObsoleteBatchModal({
  open,
  orderId,
  selectedDetails,
  onClose,
  onNavigateToDisposal,
}: ObsoleteBatchModalProps) {
  const [form] = Form.useForm();
  const [step, setStep] = useState<'confirm' | 'success'>('confirm');
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [totalObsolete, setTotalObsolete] = useState(0);

  const batchMutation = useObsoleteDetailBatchMutation();

  const computeTotalObsolete = (items: BatchItem[]) => {
    return items.reduce((sum, item) => sum + item.obsoleteCount, 0);
  };

  const [prevOpenDetails, setPrevOpenDetails] = useState<string>('');
  const openKey = open ? selectedDetails.map(d => d.id).join(',') : '';
  if (openKey && openKey !== prevOpenDetails) {
    setPrevOpenDetails(openKey);
    const items: BatchItem[] = selectedDetails.map((d) => ({
      detailId: d.id,
      skuName: d.skuName,
      currentQuantity: d.quantity,
      newQuantity: d.quantity - 1,
      obsoleteCount: 1,
    }));
    setBatchItems(items);
    setStep('confirm');
    setTotalObsolete(computeTotalObsolete(items));
  }
  if (!open && prevOpenDetails) {
    setPrevOpenDetails('');
  }

  const updateTotalObsolete = (items: BatchItem[]) => {
    setTotalObsolete(computeTotalObsolete(items));
  };

  const handleQuantityChange = (detailId: string, newQty: number | null) => {
    if (newQty === null) return;
    const updated = batchItems.map((item) => {
      if (item.detailId === detailId) {
        const obsoleteCount = Math.max(0, item.currentQuantity - newQty);
        return { ...item, newQuantity: newQty, obsoleteCount };
      }
      return item;
    });
    setBatchItems(updated);
    updateTotalObsolete(updated);
  };

  const columns: ColDef<BatchItem>[] = [
    {
      headerName: 'SKU',
      field: 'skuName',
      width: 150,
    },
    {
      headerName: '当前数量',
      field: 'currentQuantity',
      width: 100,
      cellStyle: { textAlign: 'center' } as const,
    },
    {
      headerName: '新数量',
      width: 120,
      cellRenderer: (params: ICellRendererParams<BatchItem>) => {
        const record = params.data!;
        return (
          <InputNumber
            min={0}
            max={record.currentQuantity - 1}
            value={record.newQuantity}
            onChange={(val) => handleQuantityChange(record.detailId, val)}
            className={styles.w80}
          />
        );
      },
    },
    {
      headerName: '作废数量',
      field: 'obsoleteCount',
      width: 100,
      cellStyle: { textAlign: 'center' } as const,
      cellRenderer: (params: ICellRendererParams<BatchItem>) => (
        <span className={styles.weight500}>-{params.value as number}</span>
      ),
    },
  ];

  const handleSubmit = async () => {
    try {
      await form.validateFields();
      const items = batchItems
        .filter((item) => item.obsoleteCount > 0)
        .map((item) => ({
          detailId: item.detailId,
          newQuantity: item.newQuantity,
        }));

      if (items.length === 0) {
        return;
      }

      await batchMutation.mutateAsync({
        orderId,
        items,
        reason: form.getFieldValue('reason'),
      });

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
  if (step === 'success') {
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
          title={`成功作废 ${totalObsolete} 件`}
          subTitle={`共 ${batchItems.filter((i) => i.obsoleteCount > 0).length} 个 SKU`}
          extra={
            <Space orientation="vertical" className={styles.w100}>
              <Alert
                title="已成功标记所选片子的作废状态"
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
          批量确认作废
        </span>
      }
      open={open}
      onOk={handleSubmit}
      onCancel={handleClose}
      confirmLoading={batchMutation.isPending}
      okText="确认批量作废"
      okButtonProps={{ danger: true, disabled: totalObsolete === 0 }}
      width={640}
    >
      <Form form={form} layout="vertical">
        <Alert
          type="info"
          title={`已选择 ${selectedDetails.length} 个 SKU`}
          className={styles.mb16}
        />

        <AgGridCrudPage<BatchItem>
          rowData={batchItems}
          columnDefs={columns}
          getRowId={(params) => String(params.data.detailId)}
          autoHeight
          className={styles.mb16}
          pagination={false}
          showToolbar={false}
          enableRowSelection={false}
        />

        {totalObsolete > 0 && (
          <>
            <Alert
              type="info"
              title={
                <span>
                  共 <strong>{totalObsolete}</strong> 件片子将标记为待处置
                </span>
              }
              className={styles.mb8}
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
            placeholder="请输入变更原因，如：客户批量退单"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
