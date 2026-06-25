import { Space, Spin, Tag, useTenantId, PaneCard } from '@pane/web-core';
import { Descriptions, Typography, Empty, Progress, Button, App } from 'antd';
import React, { useMemo, useState } from 'react';

import RenewalPaymentModal from './RenewalPaymentModal';
import styles from './TenantSubscriptionPage.module.css';

import {
  useBillingSubscriptionByTenantQuery,
  type BillingSubscription,
} from '@/hooks/pages/useBillingQueries';

const statusMap: Record<string, { label: string; color: string }> = {
  trialing: { label: '试用中', color: 'blue' },
  active: { label: '生效中', color: 'green' },
  past_due: { label: '已逾期', color: 'orange' },
  grace: { label: '宽限期', color: 'gold' },
  canceled: { label: '已取消', color: 'default' },
  free: { label: '免费版', color: 'cyan' },
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN');
}

function getDaysRemaining(endDate: string): number {
  const end = new Date(endDate).getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
}

export default function TenantSubscriptionPage() {
  // billing 域查询按 UUID（Subscription.tenantId），不能用 tenantCode，
  // 否则后端 prisma.subscription.findUnique({ where: { tenantId: <code> } }) 永远查不到，
  // 导致 billingSub === null 、续费按钮被错误地禁用。
  const tenantId = useTenantId();
  const { message } = App.useApp();

  // 计费域订阅（唯一数据源，每租户一条）
  const { data: billingSub, isLoading } = useBillingSubscriptionByTenantQuery(tenantId ?? undefined);

  // 续费支付弹窗开关
  const [renewModalOpen, setRenewModalOpen] = useState(false);

  const handleOpenRenewModal = (): void => {
    if (!billingSub) {
      message.error('未找到当前订阅记录，无法发起续费');
      return;
    }
    setRenewModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className={styles.padded}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className={styles.padded2}>
      {/* 当前订阅 */}
      <PaneCard title="当前订阅" className={styles.mbvar___spacing_06}>
        {billingSub ? (
          <ActiveSubscriptionCard
            sub={billingSub}
            onRenew={handleOpenRenewModal}
            renewDisabled={!billingSub}
          />
        ) : (
          <Empty description="暂无生效中的订阅" />
        )}
      </PaneCard>

      {/* 续费支付二维码弹窗 */}
      {billingSub && (
        <RenewalPaymentModal
          open={renewModalOpen}
          onClose={() => setRenewModalOpen(false)}
          subscriptionId={billingSub.id}
          planId={billingSub.planId}
          planName={billingSub.plan?.name ?? '当前套餐'}
        />
      )}
    </div>
  );
}

function ActiveSubscriptionCard({
  sub,
  onRenew,
  renewDisabled,
}: {
  sub: BillingSubscription;
  onRenew: () => void;
  renewDisabled: boolean;
}) {
  const planName = sub.plan?.name ?? '未知套餐';
  const statusInfo = statusMap[sub.status] ?? { label: sub.status, color: 'default' };

  // 试用中（trialing）状态优先使用 trialEndsAt 作为到期时间
  const endDate = sub.status === 'trialing' && sub.trialEndsAt ? sub.trialEndsAt : sub.currentPeriodEnd;
  const startDate = sub.currentPeriodStart;

  // 从权益（entitlements）中提取最大用户数
  const maxUsers = useMemo(() => {
    const ent = sub.plan?.entitlements?.find((e) => e.featureKey === 'iam.user_count_limit');
    return ent?.limitInt ?? null;
  }, [sub.plan]);

  const daysRemaining = getDaysRemaining(endDate);
  const totalDays = Math.max(
    1,
    Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)),
  );
  const progressPercent = Math.round(((totalDays - daysRemaining) / totalDays) * 100);

  return (
    <>
      <Descriptions column={2} className={styles.mbvar___spacing_05}>
        <Descriptions.Item label="套餐名称">
          <Typography.Text strong>{planName}</Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={statusInfo.color}>{statusInfo.label}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="开始日期">{formatDate(startDate)}</Descriptions.Item>
        <Descriptions.Item label="到期日期">{formatDate(endDate)}</Descriptions.Item>
        {maxUsers != null && (
          <Descriptions.Item label="用户上限">{maxUsers} 人</Descriptions.Item>
        )}
        <Descriptions.Item label="剩余天数">
          <Typography.Text type={daysRemaining <= 30 ? 'danger' : undefined}>
            {daysRemaining} 天
          </Typography.Text>
        </Descriptions.Item>
      </Descriptions>

      <div className={styles.mbvar___spacing_05}>
        <Typography.Text type="secondary" className={styles.textvar___font_size_caption}>
          订阅期限进度
        </Typography.Text>
        <Progress
          percent={progressPercent}
          status={daysRemaining <= 30 ? 'exception' : 'active'}
          size="small"
          format={() => `${daysRemaining}天`}
        />
      </div>

      <Space>
        <Button type="primary" onClick={onRenew} disabled={renewDisabled}>
          立即续费
        </Button>
      </Space>
    </>
  );
}
