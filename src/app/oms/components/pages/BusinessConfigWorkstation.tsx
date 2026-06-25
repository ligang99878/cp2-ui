import { CapsuleTabs } from '@pane/web-core';


import CheckpointSettingsPage from './CheckpointSettingsPage';
import PartnerLedgersPage from './PartnerLedgersPage';
import AgreementTab from './pricing/AgreementTab';
import SimulatorTab from './pricing/SimulatorTab';
import StandardPriceView from './pricing/StandardPriceView';
// pricing 域作为唯一源（shell-pages.ts 中 OMS 域 pricing 路由均指向此处）

/**
 * BusinessConfigWorkstation（商务工作台）
 * Tabs: 客户台账 | 关卡设置 | 物料价格 | 工序价格 | 协议价格 | 定价模拟
 */
export default function BusinessConfigWorkstation() {
  const items = [
    { key: 'partner-ledgers', label: '客户台账', children: <PartnerLedgersPage /> },
    { key: 'checkpoint-settings', label: '关卡设置', children: <CheckpointSettingsPage /> },
    { key: 'material-prices', label: '物料价格', children: <StandardPriceView fixedTargetType="MATERIAL" /> },
    { key: 'operation-prices', label: '工序价格', children: <StandardPriceView fixedTargetType="OPERATION" /> },
    { key: 'agreements', label: '协议价格', children: <AgreementTab /> },
    { key: 'simulator', label: '定价模拟', children: <SimulatorTab /> },
  ];

  return <CapsuleTabs items={items} />;
}
