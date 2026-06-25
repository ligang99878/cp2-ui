import { ArrowLeftOutlined, SaveOutlined, PlusOutlined, DollarOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Space, Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, CapsuleTabs, PaneCard } from '@pane/web-core';
import { SHIPPING_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Button, App, Input, Dropdown, Form, Divider } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useEffect, useMemo, useCallback } from 'react';

import CostPostingDrawer, { type CostPostingContext } from '../CostPostingDrawer';
import PackagingBomPickerModal, { type PackagingBomPickedItem } from '../shipping-orders/PackagingBomPickerModal';
import ShippingOrderHeaderForm from '../shipping-orders/ShippingOrderHeaderForm';
import ShippingOrderItemsGrid from '../shipping-orders/ShippingOrderItemsGrid';
import type { ShippingOrderItemRow } from '../shipping-orders/ShippingOrderItemsGrid';

import styles from './ShippingOrderDetailPage.module.css';

import { SHIPPING_ORDER_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

type PageMode = 'edit' | 'view';

const { useOne } = createCrudHooks(SHIPPING_ORDER_META);

export default function ShippingOrderDetailPage({ id }: { id: string }) {
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const updateTabLabel = useTabStore((s) => s.updateTabLabel);
  const queryClient = useQueryClient();

  const [headerForm] = Form.useForm();
  const [items, setItems] = useState<ShippingOrderItemRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [costDrawerOpen, setCostDrawerOpen] = useState(false);
  const [costContext, setCostContext] = useState<CostPostingContext>({
    sourceType: 'logistics'
  });

  const { data: orderData, isLoading } = useOne(id);

  const status = useMemo(() => {
    if (!orderData) return undefined;
    return (orderData as Record<string, unknown>).status as string;
  }, [orderData]);

  const mode: PageMode = useMemo(() => {
    if (status === 'loading') return 'edit';
    return 'view';
  }, [status]);

  const readOnly = mode === 'view';

  // Derived: fulfillment order IDs associated with this shipping order
  const fulfillmentOrderIds = useMemo(() => {
    if (!orderData) return [];
    const ids = (orderData as Record<string, unknown>).packagingOrderIds;
    return (Array.isArray(ids) ? ids : []) as string[];
  }, [orderData]);

  // Derived: BOM IDs already in this shipping order (for exclusion in picker)
  const excludeBomIds = useMemo(() => {
    return items.map((i) => i.packagingBomId).filter(Boolean) as string[];
  }, [items]);

  // Populate form and items when data loads
  useEffect(() => {
    if (!orderData) return;
    const order = orderData as Record<string, unknown>;
    void (async () => {
      await Promise.resolve();
      headerForm.setFieldsValue({
        customerName: order.customerName,
        destination: order.destination,
        estimatedArrival: order.estimatedArrival ? dayjs(order.estimatedArrival as string) : undefined,
        vehicleNo: order.vehicleNo,
        driverName: order.driverName,
        driverPhone: order.driverPhone,
        carrierName: order.carrierName,
        sealNo: order.sealNo,
        remarks: order.remarks
      });

      const existingItems = (order.items as Record<string, unknown>[]) || [];
      setItems(
        existingItems.map((item) => ({
          id: item.id as string,
          loadSeq: (item.loadSeq as number) || 0,
          huCode: item.huCode as string | undefined,
          packagingBomId: item.packagingBomId as string | undefined,
          packagingOrderId: item.packagingOrderId as string | undefined,
          weight: item.weight != null ? Number(item.weight) : undefined,
          volume: item.volume != null ? Number(item.volume) : undefined,
          pieceCount: item.pieceCount != null ? Number(item.pieceCount) : undefined,
          remarks: item.remarks as string | undefined
        }))
      );
    });
  }, [orderData, headerForm]);

  // Update tab label when order data loads
  useEffect(() => {
    if (orderData) {
      const code = (orderData as Record<string, unknown>).shipCode as string;
      if (code) {
        updateTabLabel(`shipping-orders:detail:${id}`, `发运单 ${code}`);
      }
    }
  }, [orderData, id, updateTabLabel]);

  const invalidateQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: [SHIPPING_ORDER_META.queryKey] });
    queryClient.invalidateQueries({
      queryKey: [SHIPPING_ORDER_META.queryKey, id]
    });
  }, [queryClient, id]);

  // ── Save basic info ──
  const handleSave = useCallback(async () => {
    try {
      const values = await headerForm.validateFields();
      setSaving(true);
      const payload: Record<string, unknown> = {};
      if (values.customerName !== undefined) payload.customerName = values.customerName || undefined;
      if (values.destination !== undefined) payload.destination = values.destination || undefined;
      if (values.estimatedArrival) {
        payload.estimatedArrival = (values.estimatedArrival as dayjs.Dayjs).toISOString();
      }
      if (values.vehicleNo !== undefined) payload.vehicleNo = values.vehicleNo || undefined;
      if (values.driverName !== undefined) payload.driverName = values.driverName || undefined;
      if (values.driverPhone !== undefined) payload.driverPhone = values.driverPhone || undefined;
      if (values.carrierName !== undefined) payload.carrierName = values.carrierName || undefined;
      if (values.sealNo !== undefined) payload.sealNo = values.sealNo || undefined;
      if (values.remarks !== undefined) payload.remarks = values.remarks || undefined;

      await apiClient.patch(`${SHIPPING_ORDER_META.apiEndpoint}/${id}`, payload);
      message.success('已保存');
      invalidateQueries();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '保存失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [headerForm, apiClient, id, message, invalidateQueries]);

  // ── Add items (via picker) ──
  const handleAddItems = useCallback(
    async (selectedBoms: PackagingBomPickedItem[]) => {
      try {
        setSaving(true);
        await apiClient.post(`${SHIPPING_ORDER_META.apiEndpoint}/${id}/add-items`, {
          items: selectedBoms.map((bom) => ({
            packagingBomId: bom.packagingBomId,
            huCode: bom.huCode,
            packagingOrderId: bom.packagingOrderId,
            weight: bom.weight,
            volume: bom.volume,
            pieceCount: bom.pieceCount
          }))
        });
        message.success('已追加明细');
        setAddModalOpen(false);
        invalidateQueries();
      } catch (err) {
        const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '追加失败';
        message.error(errMsg);
      } finally {
        setSaving(false);
      }
    },
    [apiClient, id, message, invalidateQueries]
  );

  // ── Remove items ──
  const handleRemoveItems = useCallback(
    async (itemIds: string[]) => {
      modal.confirm({
        title: '确认移除',
        content: `确定移除选中的 ${itemIds.length} 条明细吗？`,
        onOk: async () => {
          try {
            setSaving(true);
            for (const itemId of itemIds) {
              await apiClient.delete(`${SHIPPING_ORDER_META.apiEndpoint}/${id}/items/${itemId}`);
            }
            message.success('已移除');
            invalidateQueries();
          } catch (err) {
            const errMsg =
              (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '移除失败';
            message.error(errMsg);
          } finally {
            setSaving(false);
          }
        }
      });
    },
    [modal, apiClient, id, message, invalidateQueries]
  );

  // ── Ship ──
  const handleShip = useCallback(() => {
    modal.confirm({
      title: '确认发车',
      content: '确定要发车吗？发车后将不可修改装车明细。',
      onOk: async () => {
        try {
          setSaving(true);
          await apiClient.post(`${SHIPPING_ORDER_META.apiEndpoint}/${id}/ship`);
          message.success('已发车');
          invalidateQueries();
        } catch (err) {
          const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '发车失败';
          message.error(errMsg);
        } finally {
          setSaving(false);
        }
      }
    });
  }, [modal, apiClient, id, message, invalidateQueries]);

  // ── Cancel ──
  const handleCancel = useCallback(() => {
    let reason = '';
    modal.confirm({
      title: '取消发运单',
      content: (
        <Input.TextArea
          rows={3}
          placeholder='请输入取消原因（选填）'
          onChange={(e) => {
            reason = e.target.value;
          }}
        />
      ),
      onOk: async () => {
        try {
          setSaving(true);
          await apiClient.post(`${SHIPPING_ORDER_META.apiEndpoint}/${id}/cancel`, { reason });
          message.success('已取消');
          invalidateQueries();
        } catch (err) {
          const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '取消失败';
          message.error(errMsg);
        } finally {
          setSaving(false);
        }
      }
    });
  }, [modal, apiClient, id, message, invalidateQueries]);

  // ── Close ──
  const handleClose = useCallback(() => {
    modal.confirm({
      title: '确认关闭',
      content: '确定要关闭此发运单吗？',
      onOk: async () => {
        try {
          setSaving(true);
          await apiClient.post(`${SHIPPING_ORDER_META.apiEndpoint}/${id}/close`);
          message.success('已关闭');
          invalidateQueries();
        } catch (err) {
          const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '关闭失败';
          message.error(errMsg);
        } finally {
          setSaving(false);
        }
      }
    });
  }, [modal, apiClient, id, message, invalidateQueries]);

  // ── Sign off ──
  const handleSignOff = useCallback(() => {
    const order = orderData as Record<string, unknown>;
    openTab({
      key: `pkg-delivery-confirmations:detail:${id}`,
      label: `签收确认 ${(order?.shipCode as string) || ''}`,
      componentKey: 'PkgDeliveryConfirmationDetailPage',
      params: { shippingOrderId: id }
    });
  }, [openTab, id, orderData]);

  const handleBack = useCallback(() => {
    closeTab(`shipping-orders:detail:${id}`);
  }, [closeTab, id]);

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '发运单详情',
            children: (
              <div className={styles.flexJustify}>
                <Spin size='large' />
              </div>
            )
          }
        ]}
      />
    );
  }

  const order = orderData as Record<string, unknown> | undefined;

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '发运单详情',
          children: (
            <div className={styles.padded}>
              {/* Header Bar */}
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>{`发运单 ${(order?.shipCode as string) || ''}`}</h3>
                {status && (
                  <Tag color={statusMap[status]?.color ?? 'default'}>{statusMap[status]?.label ?? status}</Tag>
                )}
              </div>

              {/* Header Form */}
              <PaneCard size='small' className={styles.mb16}>
                <ShippingOrderHeaderForm form={headerForm} readOnly={readOnly} />
              </PaneCard>

              <Divider />

              {/* Line Items Grid */}
              <PaneCard
                size='small'
                title='装车明细'
                className={styles.mb16}
                extra={
                  !readOnly && (
                    <Button type='dashed' icon={<PlusOutlined />} onClick={() => setAddModalOpen(true)}>
                      追加明细
                    </Button>
                  )
                }
              >
                <ShippingOrderItemsGrid items={items} readOnly={readOnly} onRemove={handleRemoveItems} />
              </PaneCard>

              {/* Action Buttons */}
              <div className={styles.flexJustify2}>
                {mode === 'edit' && (
                  <Space>
                    <Button icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                      保存
                    </Button>
                    <Button type='primary' loading={saving} onClick={handleShip}>
                      发车
                    </Button>
                    <Button danger loading={saving} onClick={handleCancel}>
                      取消
                    </Button>
                  </Space>
                )}
                {status === 'shipped' && (
                  <Space>
                    <Button icon={<CheckCircleOutlined />} loading={saving} onClick={handleSignOff}>
                      签收登记
                    </Button>
                    <Dropdown
                      menu={{
                        items: [
                          { key: 'freight', label: '物流运费' },
                          { key: 'insurance', label: '货物保险' },
                          { key: 'surcharge', label: '附加费' }
                        ],
                        onClick: ({ key }) => {
                          const order = orderData as Record<string, unknown>;
                          setCostContext({
                            sourceType: 'logistics',
                            shippingOrderId: id,
                            sourceLabel: (order?.shipCode as string) || '',
                            suggestedCategory: key,
                            suggestedCostItemName:
                              key === 'freight' ? `运费-${(order?.destination as string) || ''}` : undefined
                          });
                          setCostDrawerOpen(true);
                        }
                      }}
                    >
                      <Button icon={<DollarOutlined />}>费用入账</Button>
                    </Dropdown>
                  </Space>
                )}
                {status === 'delivered' && (
                  <Space>
                    <Dropdown
                      menu={{
                        items: [
                          { key: 'freight', label: '物流运费' },
                          { key: 'insurance', label: '货物保险' },
                          { key: 'surcharge', label: '附加费' }
                        ],
                        onClick: ({ key }) => {
                          const order = orderData as Record<string, unknown>;
                          setCostContext({
                            sourceType: 'logistics',
                            shippingOrderId: id,
                            sourceLabel: (order?.shipCode as string) || '',
                            suggestedCategory: key,
                            suggestedCostItemName:
                              key === 'freight' ? `运费-${(order?.destination as string) || ''}` : undefined
                          });
                          setCostDrawerOpen(true);
                        }
                      }}
                    >
                      <Button icon={<DollarOutlined />}>费用入账</Button>
                    </Dropdown>
                    <Button loading={saving} onClick={handleClose}>
                      关闭
                    </Button>
                  </Space>
                )}
              </div>

              {/* Packaging BOM Picker Modal */}
              <PackagingBomPickerModal
                open={addModalOpen}
                onCancel={() => setAddModalOpen(false)}
                onConfirm={handleAddItems}
                packagingOrderIds={fulfillmentOrderIds}
                excludeIds={excludeBomIds}
              />

              {/* Cost Posting Drawer */}
              <CostPostingDrawer
                open={costDrawerOpen}
                onClose={() => setCostDrawerOpen(false)}
                onSuccess={() =>
                  queryClient.invalidateQueries({
                    queryKey: ['shippingCostRecords']
                  })
                }
                context={costContext}
              />
            </div>
          )
        }
      ]}
    />
  );
}
