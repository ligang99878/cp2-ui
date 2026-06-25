import { CapsuleTabs } from '@pane/web-core';

import ShippingCostRecordsPage from './ShippingCostRecordsPage';

/**
 * FinanceSettlementWorkstation（费用结算工作台）
 * Tabs: 费用管理
 */
export default function FinanceSettlementWorkstation() {
  const items = [
    { key: 'shipping-cost-records', label: '费用管理', children: <ShippingCostRecordsPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
