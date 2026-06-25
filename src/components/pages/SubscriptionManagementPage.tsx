import { CapsuleTabs } from '@pane/web-core';
import React from 'react';

import { PlansAdminContent } from '@/components/pages/PlansAdminPage';
import { BillingSubscriptionsAdminContent } from '@/components/pages/BillingSubscriptionsAdminPage';

/**
 * SubscriptionManagementPage —— 订阅管理统一入口
 *
 * 业务目的：
 *   - 将「套餐管理」与「订阅审计」合并为一个带 TAB 切换的统一页面
 *   - 套餐管理（plans）：平台运营维护套餐定义、权益矩阵、价格档位
 *   - 订阅审计（audit）：跨租户订阅状态管控视图，支持调期/取消/审计流水
 */
export default function SubscriptionManagementPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'plans',
          label: '套餐管理',
          children: <PlansAdminContent />,
        },
        {
          key: 'audit',
          label: '订阅审计',
          children: <BillingSubscriptionsAdminContent />,
        },
      ]}
    />
  );
}
