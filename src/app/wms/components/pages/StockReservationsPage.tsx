import { AgGridCrudPage, Tag, type AgCrudAction, useSiteConfig, Modal, CapsuleTabs } from '@pane/web-core';
import { STOCK_RESERVATION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App, InputNumber, Descriptions, Select } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import StorageLocationSelect from '../StorageLocationSelect';

import styles from './StockReservationsPage.module.css';

import {
  STOCK_RESERVATION_STATUS_MAP as statusMap,
  STOCK_RESERVATION_TYPE_MAP as reservationTypeMap
} from '@/app/wms/constants/wms-status';

export default function StockReservationsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  // 消耗弹窗状态
  const [consumeModalOpen, setConsumeModalOpen] = useState(false);
  const [consumeRecord, setConsumeRecord] = useState<Record<string, unknown> | null>(null);
  const [consumeQuantity, setConsumeQuantity] = useState<number | null>(null);
  const [consumeSubmitting, setConsumeSubmitting] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [STOCK_RESERVATION_META.queryKey]
    });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建' },
    {
      key: 'consume',
      label: '消耗',
      scope: 'row',
      hidden: (r) => r.status !== 'active',
      onClick: async (records) => {
        setConsumeRecord(records[0]!);
        setConsumeQuantity(null);
        setConsumeModalOpen(true);
      }
    },
    {
      key: 'release',
      label: '释放',
      scope: 'row',
      hidden: (r) => r.status !== 'active',
      confirm: '确认释放此预留？释放后将恢复可用库存。',
      onClick: async (records) => {
        await apiClient.post(`${STOCK_RESERVATION_META.apiEndpoint}/${records[0]!.id}/release`);
        invalidate();
        message.success('预留已释放');
      }
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      hidden: (r) => r.status !== 'active'
    }
  ];

  const handleConsumeSubmit = async () => {
    if (consumeQuantity == null || consumeQuantity <= 0) {
      message.warning('请输入有效的消耗数量');
      return;
    }

    setConsumeSubmitting(true);
    try {
      await apiClient.post(`${STOCK_RESERVATION_META.apiEndpoint}/${consumeRecord!.id}/consume`, {
        quantity: consumeQuantity
      });
      invalidate();
      message.success('消耗成功');
      setConsumeModalOpen(false);
    } finally {
      setConsumeSubmitting(false);
    }
  };

  const remaining = consumeRecord ? Number(consumeRecord.remainingQuantity) : 0;

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '库存预留',
          children: (
            <>
              <AgGridCrudPage
                meta={STOCK_RESERVATION_META}
                columnOverrides={{
                  reservationType: {
                    cellRenderer: ({ value }: ICellRendererParams) => {
                      const v = value as string;
                      const m = reservationTypeMap[v];
                      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
                    },
                  },
                  status: {
                    cellRenderer: ({ value }: ICellRendererParams) => {
                      const v = value as string;
                      const m = statusMap[v];
                      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
                    },
                  },
                }}
                actions={actions}
                createFormItems={<StorageLocationSelect name='warehouseId' label='仓库' />}
                statusTabs={{
                  items: [
                    { key: 'all', label: '全部' },
                    { key: 'active', label: '生效中' },
                    { key: 'consumed', label: '已消耗' },
                    { key: 'released', label: '已释放' },
                    { key: 'expired', label: '已过期' }
                  ],
                  activeKey: statusTab,
                  onChange: setStatusTab
                }}
                extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
              />
              <Modal
                title='消耗预留'
                open={consumeModalOpen}
                onCancel={() => setConsumeModalOpen(false)}
                onOk={handleConsumeSubmit}
                confirmLoading={consumeSubmitting}
                destroyOnHidden
              >
                {consumeRecord && (
                  <>
                    <Descriptions column={1} size='small' className={styles.mb16}>
                      <Descriptions.Item label='预留数量'>{Number(consumeRecord.quantity)}</Descriptions.Item>
                      <Descriptions.Item label='已消耗'>{Number(consumeRecord.consumedQuantity)}</Descriptions.Item>
                      <Descriptions.Item label='剩余可消耗'>{remaining}</Descriptions.Item>
                    </Descriptions>
                    <div>
                      <span className={styles.mr8}>消耗数量：</span>
                      <InputNumber
                        min={0.0001}
                        max={remaining}
                        value={consumeQuantity}
                        placeholder='请输入消耗数量'
                        className={styles.w200}
                        onChange={(val) => setConsumeQuantity(val)}
                      />
                    </div>
                  </>
                )}
              </Modal>
            </>
          )
        }
      ]}
    />
  );
}
