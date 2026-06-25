import ApiExplorerPage from '../../../../components/pages/ApiExplorerPage';
import DatabaseTablesPage from '../../../../components/pages/DatabaseTablesPage';
import DomainContractsPage from '../../../../components/pages/DomainContractsPage';
import ThemeSettingsPage from '../../../../components/pages/ThemeSettingsPage';
import { CapsuleTabs } from '@pane/web-core';

/**
 * SystemToolsWorkstation（系统工具工作台）
 * Tabs: 数据库表 | API浏览器 | 域间契约 | 外观
 *
 * 合并原"开发者工具"分组下的系统工具与外观设置为单一 Tab 工作台。
 */
export default function SystemToolsWorkstation() {
  const items = [
    { key: 'database-tables', label: '数据库表', children: <DatabaseTablesPage /> },
    { key: 'api-explorer', label: 'API浏览器', children: <ApiExplorerPage /> },
    { key: 'domain-contracts', label: '域间契约', children: <DomainContractsPage /> },
    { key: 'appearance', label: '外观', children: <ThemeSettingsPage embedded /> },
  ];
  return <CapsuleTabs items={items} />;
}
