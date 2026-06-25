import { CapsuleTabs } from '@pane/web-core';

import GroupingRulesConfigPage from './production/GroupingRulesConfigPage';
import LabelSettingsPage from './production/LabelSettingsPage';
import OptimizationParamsPage from './production/OptimizationParamsPage';
import ProductionSettingsPage from './production/ProductionSettingsPage';

interface ProductionConfigWorkstationProps {
  /** 从"去配置"跳转时传入，默认选中的 Tab key */
  defaultTab?: string;
}

/**
 * ProductionConfigWorkstation（生产配置工作台）
 * Tabs: 生产设置 | 分组规则 | 标签设置 | 优化参数
 */
export default function ProductionConfigWorkstation({ defaultTab: _defaultTab }: ProductionConfigWorkstationProps) {

  const items = [
    { key: 'production-settings', label: '生产设置', children: <ProductionSettingsPage /> },
    { key: 'grouping-rules', label: '分组规则', children: <GroupingRulesConfigPage /> },
    { key: 'label-settings', label: '标签设置', children: <LabelSettingsPage /> },
    { key: 'optimization-params', label: '优化参数', children: <OptimizationParamsPage /> },
  ];
  return <CapsuleTabs items={items} />;
}
