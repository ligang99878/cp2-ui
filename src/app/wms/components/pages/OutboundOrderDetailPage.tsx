import { ArrowLeftOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { Space, Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, CapsuleTabs, PaneCard } from '@pane/web-core';
import { OUTBOUND_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Button, App, Divider } from 'antd';
import { Form } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback } from 'react';

import OutboundOrderHeaderForm from '../outbound-orders/OutboundOrderHeaderForm';
import OutboundOrderLinesGrid from '../outbound-orders/OutboundOrderLinesGrid';
import type { OutboundLineRow } from '../outbound-orders/OutboundOrderLinesGrid';

import styles from './OutboundOrderDetailPage.module.css';

import { OUTBOUND_ORDER_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

type PageMode = 'create' | 'edit' | 'view';

const { useOne } = createCrudHooks(OUTBOUND_ORDER_META);

export default function OutboundOrderDetailPage({ id }: { id: string }) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const updateTabLabel = useTabStore((s) => s.updateTabLabel);
  const queryClient = useQueryClient();

  const [headerForm] = Form.useForm();
  const [lines, setLines] = useState<OutboundLineRow[]>([]);
  const [saving, setSaving] = useState(false);

  const isNew = id === 'NEW';
  const { data: orderData, isLoading } = useOne(isNew ? '' : id);

  // Determine page mode
  const mode: PageMode = (() => {
    if (isNew) return 'create';
    if (!orderData) return 'view';
    const status = (orderData as Record<string, unknown>).status as string;
    if (status === 'draft' || status === 'rejected') return 'edit';
    return 'view';
  })();

  const readOnly = mode === 'view';

  // Populate form and lines when data loads
  useEffect(() => {
    if (!orderData || isNew) return;
    const order = orderData as Record<string, unknown>;
    void (async () => {
      await Promise.resolve();
      headerForm.setFieldsValue({
        outboundType: order.outboundType,
        warehouseId: order.warehouseId,
        outboundDate: order.outboundDate ? dayjs(order.outboundDate as string) : undefined,
        customerName: order.customerName,
        referenceCode: order.referenceCode,
        deliveryAddress: order.deliveryAddress,
        remarks: order.remarks
      });

      const existingLines = (order.lines as Record<string, unknown>[]) || [];
      setLines(
        existingLines.map((l) => ({
          _tempId: (l.id as string) || crypto.randomUUID(),
          id: l.id as string,
          lineSeq: l.lineSeq as number,
          stockLevelId: l.stockLevelId as string | undefined,
          itemId: l.itemId as string | undefined,
          skuId: l.skuId as string | undefined,
          itemName: l.itemName as string | undefined,
          skuName: l.skuName as string | undefined,
          batchNo: l.batchNo as string | undefined,
          locationId: l.locationId as string | undefined,
          locationName: l.locationName as string | undefined,
          quantity: Number(l.quantity) || 0,
          unit: (l.unit as string) || '',
          remarks: l.remarks as string | undefined
        }))
      );
    })();
  }, [orderData, isNew, headerForm]);

  // Set default values for create mode
  useEffect(() => {
    if (isNew) {
      headerForm.setFieldsValue({ outboundDate: dayjs() });
    }
  }, [isNew, headerForm]);

  const validateLines = useCallback(
    (requireLines: boolean): string[] => {
      const errors: string[] = [];
      if (requireLines && lines.length === 0) {
        errors.push('请至少添加一行明细');
      }
      lines.forEach((line, idx) => {
        if (!line.quantity || line.quantity <= 0) {
          errors.push(`第 ${idx + 1} 行：数量必须大于 0`);
        }
        if (!line.unit) {
          errors.push(`第 ${idx + 1} 行：单位不能为空`);
        }
      });
      return errors;
    },
    [lines]
  );

  const buildPayload = useCallback(
    (headerValues: Record<string, unknown>) => ({
      outboundType: headerValues.outboundType,
      warehouseId: headerValues.warehouseId,
      outboundDate: headerValues.outboundDate ? (headerValues.outboundDate as dayjs.Dayjs).toISOString() : undefined,
      customerName: headerValues.customerName || undefined,
      referenceCode: headerValues.referenceCode || undefined,
      deliveryAddress: headerValues.deliveryAddress || undefined,
      remarks: headerValues.remarks || undefined,
      lines: lines.map((line) => ({
        itemId: line.itemId || line.itemName || '',
        skuId: line.skuId || line.skuName || '',
        itemName: line.itemName,
        skuName: line.skuName,
        batchNo: line.batchNo,
        locationId: line.locationId,
        locationName: line.locationName,
        quantity: line.quantity,
        unit: line.unit,
        stockLevelId: line.stockLevelId,
        remarks: line.remarks
      }))
    }),
    [lines]
  );

  const handleSave = useCallback(async () => {
    try {
      const headerValues = await headerForm.validateFields();
      const lineErrors = validateLines(false);
      if (lineErrors.length > 0) {
        message.error(lineErrors[0]);
        return;
      }

      setSaving(true);
      const payload = buildPayload(headerValues);

      if (mode === 'create') {
        const res = await apiClient.post(OUTBOUND_ORDER_META.apiEndpoint, payload);
        const newId = (res.data as Record<string, unknown>).id as string;
        const newCode = (res.data as Record<string, unknown>).outboundCode as string;
        message.success('出库单已保存');
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey]
        });
        // Switch to edit mode by opening the new detail tab
        closeTab(`outbound-orders:detail:NEW`);
        openTab({
          key: `outbound-orders:detail:${newId}`,
          label: `出库单 ${newCode}`,
          componentKey: 'OutboundOrderDetailPage',
          params: { id: newId }
        });
      } else {
        await apiClient.patch(`${OUTBOUND_ORDER_META.apiEndpoint}/${id}`, payload);
        message.success('已保存');
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey, id]
        });
      }
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return; // form validation error
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '保存失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [mode, headerForm, validateLines, buildPayload, apiClient, id, message, queryClient, closeTab, openTab]);

  const handleSubmit = useCallback(async () => {
    try {
      const headerValues = await headerForm.validateFields();
      const lineErrors = validateLines(true);
      if (lineErrors.length > 0) {
        message.error(lineErrors[0]);
        return;
      }

      setSaving(true);
      const payload = buildPayload(headerValues);

      let orderId = id;
      if (mode === 'create') {
        const res = await apiClient.post(OUTBOUND_ORDER_META.apiEndpoint, payload);
        orderId = (res.data as Record<string, unknown>).id as string;
      } else {
        await apiClient.patch(`${OUTBOUND_ORDER_META.apiEndpoint}/${id}`, payload);
      }

      await apiClient.post(`${OUTBOUND_ORDER_META.apiEndpoint}/${orderId}/submit`);
      message.success('已提交审批');
      queryClient.invalidateQueries({
        queryKey: [OUTBOUND_ORDER_META.queryKey]
      });

      if (mode === 'create') {
        closeTab(`outbound-orders:detail:NEW`);
        openTab({
          key: `outbound-orders:detail:${orderId}`,
          label: '出库单详情',
          componentKey: 'OutboundOrderDetailPage',
          params: { id: orderId }
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey, id]
        });
      }
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '提交失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [mode, headerForm, validateLines, buildPayload, apiClient, id, message, queryClient, closeTab, openTab]);

  const handleApprove = useCallback(
    async (action: 'approve' | 'reject') => {
      try {
        setSaving(true);
        await apiClient.post(`${OUTBOUND_ORDER_META.apiEndpoint}/${id}/approve`, { action });
        message.success(action === 'approve' ? '已审批通过' : '已驳回');
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [OUTBOUND_ORDER_META.queryKey, id]
        });
      } catch (err) {
        const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
        message.error(errMsg);
      } finally {
        setSaving(false);
      }
    },
    [apiClient, id, message, queryClient]
  );

  const handleBack = () => {
    closeTab(`outbound-orders:detail:${id}`);
  };

  // Update tab label when order data loads
  useEffect(() => {
    if (orderData && !isNew) {
      const code = (orderData as Record<string, unknown>).outboundCode as string;
      if (code) {
        updateTabLabel(`outbound-orders:detail:${id}`, `出库单 ${code}`);
      }
    }
  }, [orderData, isNew, id, updateTabLabel]);

  if (!isNew && isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '出库单详情',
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
  const status = order?.status as string | undefined;

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '出库单详情',
          children: (
            <div className={styles.padded}>
              {/* Header Bar */}
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>
                  {isNew ? '新建出库单' : `出库单 ${(order?.outboundCode as string) || ''}`}
                </h3>
                {status && (
                  <Tag color={statusMap[status]?.color ?? 'default'}>{statusMap[status]?.label ?? status}</Tag>
                )}
              </div>

              {/* Header Form */}
              <PaneCard size='small' className={styles.mb16}>
                <OutboundOrderHeaderForm form={headerForm} readOnly={readOnly} />
              </PaneCard>

              <Divider />

              {/* Line Items Grid */}
              <PaneCard size='small' title='出库明细' className={styles.mb16}>
                <OutboundOrderLinesGrid lines={lines} onChange={setLines} readOnly={readOnly} />
              </PaneCard>

              {/* Action Buttons */}
              <div className={styles.flexJustify2}>
                {mode === 'create' && (
                  <Space>
                    <Button icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                      保存草稿
                    </Button>
                    <Button type='primary' icon={<SendOutlined />} loading={saving} onClick={handleSubmit}>
                      保存并提交
                    </Button>
                  </Space>
                )}
                {mode === 'edit' && (
                  <Space>
                    <Button icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                      保存
                    </Button>
                    <Button type='primary' icon={<SendOutlined />} loading={saving} onClick={handleSubmit}>
                      提交审批
                    </Button>
                  </Space>
                )}
                {mode === 'view' && status === 'pending_approval' && (
                  <Space>
                    <Button type='primary' loading={saving} onClick={() => handleApprove('approve')}>
                      审批通过
                    </Button>
                    <Button danger loading={saving} onClick={() => handleApprove('reject')}>
                      驳回
                    </Button>
                  </Space>
                )}
              </div>
            </div>
          )
        }
      ]}
    />
  );
}
