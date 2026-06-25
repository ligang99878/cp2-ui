import { Space, Spin, PANE_CARD_BODY, PaneCard } from '@pane/web-core';

import { useQueryClient } from '@tanstack/react-query';
import { Modal, Result, Typography, Button, App, Row, Col } from 'antd';
import { QRCodeSVG } from 'qrcode.react';
import React, { useEffect, useMemo, useState } from 'react';

import styles from './RenewalPaymentModal.module.css';

import {
  useCreateRenewalOrderMutation,
  usePaymentOrderStatusQuery,
  usePricesByPlanQuery,
  type BillingPrice,
} from '@/hooks/pages/useBillingQueries';
import { designTokens } from '@pane/web-core';

/** 弹窗内部展示阶段 */
type PaymentStage = 'idle' | 'loading' | 'scanning' | 'success' | 'error';

/** 续费支付弹窗属性 */
export interface RenewalPaymentModalProps {
  open: boolean;
  onClose: () => void;
  /** 计费域 BillingSubscription.id */
  subscriptionId: string;
  /** 计费域 Plan.id，弹窗内部按此查询定价列表 */
  planId: string;
  /** 套餐名称（展示用） */
  planName: string;
}

/** 计费周期中文标签 */
function getIntervalLabel(interval: string, intervalCount: number): string {
  if (interval === 'week') return intervalCount > 1 ? `${intervalCount}周付` : '周付';
  if (interval === 'month') return intervalCount > 1 ? `${intervalCount}月付` : '月付';
  if (interval === 'half_year') return intervalCount > 1 ? `${intervalCount}半年付` : '半年付';
  if (interval === 'year') return intervalCount > 1 ? `${intervalCount}年付` : '年付';
  if (interval === 'lifetime') return '终身';
  return interval;
}

/** 计费周期排序权重（年付优先） */
const INTERVAL_SORT: Record<string, number> = { week: 0, month: 1, half_year: 2, year: 3, lifetime: 4 };

/**
 * 续费支付弹窗。
 *
 * 阶段：
 *  - idle：选择续费周期（月付/年付/终身）
 *  - loading：调用 /billing/payments/renew-order 创建订单中
 *  - scanning：渲染二维码 + 3 秒轮询订单状态
 *  - success：订单 paid，刷新订阅缓存
 *  - error：创建订单失败
 */
export default function RenewalPaymentModal({
  open,
  onClose,
  subscriptionId,
  planId,
  planName,
}: RenewalPaymentModalProps): React.ReactElement {
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const [orderId, setOrderId] = useState<string | null>(null);
  const [codeUrl, setCodeUrl] = useState<string | null>(null);
  const [paymentStage, setPaymentStage] = useState<PaymentStage>('idle');
  const [selectedPriceId, setSelectedPriceId] = useState<string | null>(null);

  // 按 planId 查询所有定价
  const { data: prices = [], isLoading: pricesLoading } = usePricesByPlanQuery(planId);

  // 仅筛选 isActive 的定价，并按周期排序
  const activePrices = useMemo(
    () =>
      prices
        .filter((p) => p.isActive)
        .sort((a, b) => (INTERVAL_SORT[a.interval] ?? 99) - (INTERVAL_SORT[b.interval] ?? 99)),
    [prices],
  );

  // 默认选中 year（年付），无 year 则选第一个
  useEffect(() => {
    if (activePrices.length > 0 && !selectedPriceId) {
      const yearPrice = activePrices.find((p) => p.interval === 'year');
      setSelectedPriceId((yearPrice ?? activePrices[0]!).id);
    }
  }, [activePrices, selectedPriceId]);

  const selectedPrice = useMemo(
    () => activePrices.find((p) => p.id === selectedPriceId) ?? null,
    [activePrices, selectedPriceId],
  );

  const createOrderMutation = useCreateRenewalOrderMutation();
  // 仅在 scanning 阶段轮询，避免支付完成后继续轮询
  const { data: orderStatus } = usePaymentOrderStatusQuery(
    paymentStage === 'scanning' ? orderId : null,
  );

  // 用户点击「确认支付」后创建订单
  const handleConfirmPay = (): void => {
    if (!selectedPriceId) return;
    setPaymentStage('loading');
    createOrderMutation.mutate(
      { subscriptionId, priceId: selectedPriceId },
      {
        onSuccess: (data) => {
          setOrderId(data.orderId);
          setCodeUrl(data.codeUrl);
          setPaymentStage('scanning');
        },
        onError: (error: Error & { code?: string; status?: number }) => {
          console.error('[RenewalPayment] 创建续费订单失败:', error);
          setPaymentStage('error');
        },
      },
    );
  };

  // 监听轮询结果：paid 即结算
  useEffect(() => {
    if (orderStatus?.status === 'paid') {
      setPaymentStage('success');
      message.success('支付成功');
      // 刷新订阅相关查询
      queryClient.invalidateQueries({ queryKey: ['billing'] });
      queryClient.invalidateQueries({ queryKey: ['tenantSubscription'] });
    }
  }, [orderStatus, message, queryClient]);

  // 关闭时重置内部状态
  const handleClose = (): void => {
    setOrderId(null);
    setCodeUrl(null);
    setPaymentStage('idle');
    setSelectedPriceId(null);
    onClose();
  };

  return (
    <Modal
      title="续费支付"
      open={open}
      onCancel={handleClose}
      footer={null}
      width={480}
      destroyOnHidden
    >
      {paymentStage === 'idle' && (
        <div>
          <Typography.Title level={5} className={styles.mbvar___spacing_04}>
            选择续费周期
          </Typography.Title>

          {pricesLoading ? (
            <div className={styles.padded}>
              <Spin size="large" />
            </div>
          ) : activePrices.length === 0 ? (
            <EmptyState message="当前套餐暂无可用定价" />
          ) : (
            <>
              <Row gutter={[12, 12]}>
                {activePrices.map((price) => (
                  <Col span={24} key={price.id}>
                    <PriceCard
                      price={price}
                      selected={price.id === selectedPriceId}
                      onClick={() => setSelectedPriceId(price.id)}
                    />
                  </Col>
                ))}
              </Row>

              <div className={styles.styled}>
                <Button
                  type="primary"
                  size="large"
                  block
                  disabled={!selectedPriceId}
                  onClick={handleConfirmPay}
                >
                  确认支付
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {paymentStage === 'loading' && (
        <div className={styles.padded}>
          <Spin size="large" />
          <Typography.Text className={styles.styled2}>
            正在生成支付订单...
          </Typography.Text>
        </div>
      )}

      {paymentStage === 'scanning' && codeUrl && selectedPrice && (
        <div className={styles.textCenter}>
          <Space direction="vertical" size="middle" align="center">
            <Typography.Title level={4} className={styles.margin0}>
              {planName} — {getIntervalLabel(selectedPrice.interval, selectedPrice.intervalCount)}
            </Typography.Title>
            <Typography.Text type="secondary">应付金额</Typography.Text>
            <Typography.Title level={2} className={styles.colored}>
              ¥{(selectedPrice.amountCent / 100).toFixed(2)}
            </Typography.Title>
            <div
              className={styles.padded2}
            >
              <QRCodeSVG value={codeUrl} size={200} />
            </div>
            <Typography.Text type="secondary">
              请使用微信扫一扫完成支付
            </Typography.Text>
            <Spin size="small" />
            <Typography.Text type="secondary" className={styles.text12}>
              支付完成后将自动跳转...
            </Typography.Text>
          </Space>
        </div>
      )}

      {paymentStage === 'success' && selectedPrice && (
        <Result
          status="success"
          title="支付成功"
          subTitle={`${planName} 已续费成功，新增${getIntervalLabel(selectedPrice.interval, selectedPrice.intervalCount).replace('付', '')}有效期`}
          extra={
            <Button type="primary" onClick={handleClose}>
              完成
            </Button>
          }
        />
      )}

      {paymentStage === 'error' && (
        <Result
          status="error"
          title="订单创建失败"
          subTitle="请稍后重试"
          extra={
            <Button type="primary" onClick={handleClose}>
              关闭
            </Button>
          }
        />
      )}
    </Modal>
  );
}

/** 单个定价选择卡片 */
function PriceCard({
  price,
  selected,
  onClick,
}: {
  price: BillingPrice;
  selected: boolean;
  onClick: () => void;
}): React.ReactElement {

  const amountYuan = (price.amountCent / 100).toFixed(2);
  const { interval, intervalCount } = price;
  const label = getIntervalLabel(interval, intervalCount);
  const unitSuffix =
    interval === 'week' ? (intervalCount > 1 ? `元/${intervalCount}周` : '元/周') :
    interval === 'month' ? (intervalCount > 1 ? `元/${intervalCount}月` : '元/月') :
    interval === 'half_year' ? (intervalCount > 1 ? `元/${intervalCount}半年` : '元/半年') :
    interval === 'year' ? (intervalCount > 1 ? `元/${intervalCount}年` : '元/年') :
    '元（终身）';

  return (
    <PaneCard
      size="small" preset="COMPACT"
      hoverable
      onClick={onClick}
      style={{
        cursor: 'pointer',
        border: selected ? '2px solid var(--interactive)' : '1px solid designTokens.layer01',
        background: selected ? 'var(--interactive-subtle, rgba(22,119,255,0.04))' : undefined,
      }}
    >
      <div className={styles.flexCenter}>
        <Typography.Text strong>{label}</Typography.Text>
        <Typography.Title level={4} style={{ margin: 0, color: selected ? 'var(--interactive)' : undefined }}>
          ¥{amountYuan} <Typography.Text type="secondary" className={styles.weightnormal}>{unitSuffix}</Typography.Text>
        </Typography.Title>
      </div>
    </PaneCard>
  );
}

/** 空状态 */
function EmptyState({ message }: { message: string }): React.ReactElement {
  return (
    <div className={styles.padded3}>
      <Typography.Text type="secondary">{message}</Typography.Text>
    </div>
  );
}
