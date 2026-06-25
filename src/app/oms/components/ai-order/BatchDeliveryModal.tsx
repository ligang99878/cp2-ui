import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { Modal } from '@pane/web-core';
import { Input, DatePicker, Select, Button } from 'antd';
import React, { useState } from 'react';

import styles from './BatchDeliveryModal.module.css';
import type { OrderProduct } from './types';


interface BatchDeliveryModalProps {
  open: boolean;
  orders: OrderProduct[];
  onConfirm: () => void;
  onCancel: () => void;
}

interface BatchItem {
  key: string;
  name: string;
}

let batchKey = 0;

export default function BatchDeliveryModal({ open, orders, onConfirm, onCancel }: BatchDeliveryModalProps) {
  const [batches, setBatches] = useState<BatchItem[]>([
    { key: `b${++batchKey}`, name: '第一批' },
  ]);

  const addBatch = () => {
    setBatches([...batches, { key: `b${++batchKey}`, name: `第${batches.length + 1}批` }]);
  };

  const removeBatch = (key: string) => {
    if (batches.length <= 1) return;
    setBatches(batches.filter(b => b.key !== key));
  };

  const productOptions = orders.flatMap(o =>
    o.specifications.map(s => ({
      value: s.id,
      label: `${o.productName} - ${s.width}x${s.height} x${s.quantity}`,
    }))
  );

  return (
    <Modal
      title="分批交货设置"
      open={open}
      onOk={onConfirm}
      onCancel={onCancel}
      okText="确认"
      cancelText="取消"
      width={700}
      mask={{ closable: false }}
    >
      <div className={styles.flexCol}>
        {batches.map((batch, idx) => (
          <div key={batch.key} className={styles.padded}>
            <div className={styles.flexCenter}>
              <span className={styles.weight500}>批次 {idx + 1}</span>
              {batches.length > 1 && (
                <DeleteOutlined className={styles.colored} onClick={() => removeBatch(batch.key)} />
              )}
            </div>
            <div className={styles.flexCol2}>
              <div className={styles.flexAlign}>
                <span className={styles.colored2}>
                  <span className={styles.support_error}>*</span>批次名称
                </span>
                <Input size="small" className={styles.flex1} defaultValue={batch.name} placeholder="输入批次名称" />
              </div>
              <div className={styles.flexAlign}>
                <span className={styles.colored2}>
                  <span className={styles.support_error}>*</span>交期
                </span>
                <DatePicker size="small" className={styles.flex1} placeholder="选择交期" />
              </div>
              <div className={styles.flexAlign}>
                <span className={styles.colored2}>
                  <span className={styles.support_error}>*</span>交付产品
                </span>
                <Select
                  size="small"
                  mode="multiple"
                  className={styles.flex1}
                  placeholder="选择交付产品"
                  options={productOptions}
                  maxTagCount={2}
                />
              </div>
            </div>
          </div>
        ))}
        <Button type="dashed" icon={<PlusOutlined />} onClick={addBatch} block>
          添加批次
        </Button>
      </div>
    </Modal>
  );
}
