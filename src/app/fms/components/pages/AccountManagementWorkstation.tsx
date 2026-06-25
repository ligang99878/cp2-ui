import AccountOperationsPage from '../../../../components/pages/AccountOperationsPage';
import PartnerAccountsPage from '../../../../components/pages/PartnerAccountsPage';
import { CapsuleTabs } from '@pane/web-core';

/**
 * AccountManagementWorkstation（账户管理工作台）
 * Tabs: 业务伙伴账户 | 账户流水
 */
export default function AccountManagementWorkstation() {
  const items = [
    { key: 'partner-accounts', label: '业务伙伴账户', children: <PartnerAccountsPage /> },
    { key: 'account-operations', label: '账户流水', children: <AccountOperationsPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
