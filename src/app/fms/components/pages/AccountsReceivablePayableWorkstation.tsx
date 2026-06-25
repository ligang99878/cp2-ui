import PaymentDisbursementsPage from '../../../../components/pages/fms/PaymentDisbursementsPage';
import PaymentReceiptsPage from '../../../../components/pages/fms/PaymentReceiptsPage';
import ReceivablesPayablesPage from '../../../../components/pages/fms/ReceivablesPayablesPage';
import { CapsuleTabs } from '@pane/web-core';

/**
 * AccountsReceivablePayableWorkstation（账款管理工作台）
 * Tabs: 应收应付 | 收款 | 付款
 */
export default function AccountsReceivablePayableWorkstation() {
  const items = [
    { key: 'receivables-payables', label: '应收应付', children: <ReceivablesPayablesPage /> },
    { key: 'payment-receipts', label: '收款', children: <PaymentReceiptsPage /> },
    { key: 'payment-disbursements', label: '付款', children: <PaymentDisbursementsPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
