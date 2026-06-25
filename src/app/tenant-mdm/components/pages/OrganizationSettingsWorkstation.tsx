import TenantBusinessParamsPage from '../../../../components/pages/TenantBusinessParamsPage';
import TenantFactoryInfoPage from '../../../../components/pages/TenantFactoryInfoPage';
import TenantMembersPage from '../../../../components/pages/TenantMembersPage';
import { CapsuleTabs } from '@pane/web-core';
import StorageLocationsPage from '../../../wms/components/pages/StorageLocationsPage';

/**
 * OrganizationSettingsWorkstation（组织设置工作台）
 * Tabs（页签）: 仓储库位 | 工厂信息 | 商务参数 | 成员管理
 */
export default function OrganizationSettingsWorkstation() {
  const items = [
    { key: 'storage-locations', label: '仓储库位', children: <StorageLocationsPage /> },
    { key: 'factory-info', label: '工厂信息', children: <TenantFactoryInfoPage /> },
    { key: 'business-params', label: '商务参数', children: <TenantBusinessParamsPage /> },
    { key: 'members', label: '成员管理', children: <TenantMembersPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
