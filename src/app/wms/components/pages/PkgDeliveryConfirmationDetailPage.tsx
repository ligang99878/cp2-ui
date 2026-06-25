import { ArrowLeftOutlined, CheckCircleOutlined, UploadOutlined } from '@ant-design/icons';
import { Space, Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, CapsuleTabs, PaneCard } from '@pane/web-core';
import { SHIPPING_ORDER_META, PKG_DELIVERY_CONFIRMATION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Button, App, Form, Input, InputNumber, DatePicker, Segmented, Upload, Row, Col, Divider } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback } from 'react';

import styles from './PkgDeliveryConfirmationDetailPage.module.css';

type OverallStatus = 'accepted' | 'partial' | 'rejected';

const statusOptions = [
  { label: '全部签收', value: 'accepted' },
  { label: '部分签收', value: 'partial' },
  { label: '拒收', value: 'rejected' }
];

const { useOne: useShippingOrder } = createCrudHooks(SHIPPING_ORDER_META);

export default function PkgDeliveryConfirmationDetailPage({ shippingOrderId }: { shippingOrderId: string }) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);
  const queryClient = useQueryClient();

  const [form] = Form.useForm();
  const [overallStatus, setOverallStatus] = useState<OverallStatus>('accepted');
  const [saving, setSaving] = useState(false);

  // Fetch shipping order data for pre-fill
  const { data: shippingData, isLoading } = useShippingOrder(shippingOrderId);

  // Pre-fill form from shipping order
  useEffect(() => {
    if (!shippingData) return;
    const order = shippingData as Record<string, unknown>;
    const items = (order.items as Record<string, unknown>[]) || [];
    const totalHuCount = items.length || 0;

    form.setFieldsValue({
      shipCode: order.shipCode,
      customerName: order.customerName,
      totalHuCount,
      acceptedCount: totalHuCount, // Default: accept all
      damagedCount: 0,
      missingCount: 0,
      receivedBy: '',
      receivedAt: dayjs()
    });
  }, [shippingData, form]);

  // Handle status change
  const handleStatusChange = useCallback(
    (value: string | number) => {
      const status = value as OverallStatus;
      setOverallStatus(status);

      const totalHuCount = form.getFieldValue('totalHuCount') || 0;
      if (status === 'accepted') {
        form.setFieldsValue({
          acceptedCount: totalHuCount,
          damagedCount: 0,
          missingCount: 0
        });
      } else if (status === 'rejected') {
        form.setFieldsValue({
          acceptedCount: 0,
          damagedCount: 0,
          missingCount: totalHuCount
        });
      }
    },
    [form]
  );

  // Auto-detect status from counts
  const handleCountChange = useCallback(() => {
    const totalHuCount = form.getFieldValue('totalHuCount') || 0;
    const acceptedCount = form.getFieldValue('acceptedCount') || 0;

    if (acceptedCount === 0 && totalHuCount > 0) {
      setOverallStatus('rejected');
    } else if (acceptedCount === totalHuCount) {
      setOverallStatus('accepted');
    } else {
      setOverallStatus('partial');
    }
  }, [form]);

  // Submit and confirm
  const handleSubmit = useCallback(async () => {
    try {
      await form.validateFields();
      setSaving(true);

      const values = form.getFieldsValue();
      // Create the confirmation
      const createPayload = {
        shippingOrderId,
        receivedBy: values.receivedBy || undefined,
        totalHuCount: values.totalHuCount,
        acceptedCount: values.acceptedCount,
        damagedCount: values.damagedCount || 0,
        missingCount: values.missingCount || 0,
        signatureUrl: values.signatureUrl || undefined,
        photos: values.photos || undefined,
        remarks: values.remarks || undefined
      };

      const res = await apiClient.post(PKG_DELIVERY_CONFIRMATION_META.apiEndpoint, createPayload);
      const newId = (res.data as Record<string, unknown>).id as string;

      // Confirm immediately
      await apiClient.post(`${PKG_DELIVERY_CONFIRMATION_META.apiEndpoint}/${newId}/confirm`, {
        overallStatus,
        receivedBy: values.receivedBy || undefined,
        acceptedCount: values.acceptedCount,
        damagedCount: values.damagedCount || 0,
        missingCount: values.missingCount || 0,
        signatureUrl: values.signatureUrl || undefined,
        photos: values.photos || undefined,
        remarks: values.remarks || undefined
      });

      message.success('签收已确认');
      queryClient.invalidateQueries({
        queryKey: [PKG_DELIVERY_CONFIRMATION_META.queryKey]
      });
      queryClient.invalidateQueries({
        queryKey: [SHIPPING_ORDER_META.queryKey]
      });
      closeTab(`pkg-delivery-confirmations:detail:${shippingOrderId}`);
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '提交失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [form, overallStatus, shippingOrderId, apiClient, message, queryClient, closeTab]);

  const handleBack = useCallback(() => {
    closeTab(`pkg-delivery-confirmations:detail:${shippingOrderId}`);
  }, [closeTab, shippingOrderId]);

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '签收详情',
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

  const order = shippingData as Record<string, unknown> | undefined;

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '签收详情',
          children: (
            <div className={styles.padded}>
              {/* Header Bar */}
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>包装签收登记</h3>
                {order && <Tag color='blue'>发运单: {order.shipCode as string}</Tag>}
              </div>

              {/* Shipping Info Card (read-only) */}
              <PaneCard size='small' title='发运信息' className={styles.mb16}>
                <Row gutter={16}>
                  <Col span={6}>
                    <Form.Item label='发运单号'>
                      <Input value={order?.shipCode as string} disabled />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label='客户名称'>
                      <Input value={order?.customerName as string} disabled />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label='目的地'>
                      <Input value={order?.destination as string} disabled />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label='车牌号'>
                      <Input value={order?.vehicleNo as string} disabled />
                    </Form.Item>
                  </Col>
                </Row>
              </PaneCard>

              <Divider />

              {/* Confirmation Result Card */}
              <PaneCard size='small' title='签收结果' className={styles.mb16}>
                <Form form={form} layout='vertical' onValuesChange={handleCountChange}>
                  <Row gutter={16}>
                    <Col span={24}>
                      <Form.Item label='签收状态'>
                        <Segmented options={statusOptions} value={overallStatus} onChange={handleStatusChange} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col span={6}>
                      <Form.Item label='HU总数' name='totalHuCount'>
                        <InputNumber className={styles.w100} min={0} disabled />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item label='接收数' name='acceptedCount' rules={[{ required: true }]}>
                        <InputNumber className={styles.w100} min={0} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item label='损坏数' name='damagedCount'>
                        <InputNumber className={styles.w100} min={0} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item label='缺失数' name='missingCount'>
                        <InputNumber className={styles.w100} min={0} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col span={6}>
                      <Form.Item label='签收人' name='receivedBy'>
                        <Input placeholder='请输入签收人' />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item label='签收时间' name='receivedAt'>
                        <DatePicker showTime className={styles.w100} />
                      </Form.Item>
                    </Col>
                  </Row>
                </Form>
              </PaneCard>

              <Divider />

              {/* Evidence Card */}
              <PaneCard size='small' title='签收凭证' className={styles.mb16}>
                <Form form={form} layout='vertical'>
                  <Row gutter={16}>
                    <Col span={8}>
                      <Form.Item label='货物照片' name='photos'>
                        <Upload listType='picture-card' maxCount={5}>
                          <div>
                            <UploadOutlined />
                            <div className={styles.mt4}>上传</div>
                          </div>
                        </Upload>
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label='签名图片' name='signatureUrl'>
                        <Upload listType='picture-card' maxCount={1}>
                          <div>
                            <UploadOutlined />
                            <div className={styles.mt4}>上传签名</div>
                          </div>
                        </Upload>
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label='备注' name='remarks'>
                        <Input.TextArea rows={3} placeholder='备注信息' />
                      </Form.Item>
                    </Col>
                  </Row>
                </Form>
              </PaneCard>

              {/* Action Buttons */}
              <div className={styles.flexJustify2}>
                <Space>
                  <Button onClick={handleBack}>取消</Button>
                  <Button type='primary' icon={<CheckCircleOutlined />} loading={saving} onClick={handleSubmit}>
                    提交签收
                  </Button>
                </Space>
              </div>
            </div>
          )
        }
      ]}
    />
  );
}
