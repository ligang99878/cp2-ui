import CharacteristicsPage from '../../../../components/pages/CharacteristicsPage';
import UnitsOfMeasurePage from '../../../../components/pages/UnitsOfMeasurePage';
import { AgCrudToolbarPortalContext, CapsuleTabs } from '@pane/web-core';

/**
 * BaseParametersWorkstation（基础参数工作台）
 * Tabs: 特征值 | 计量单位
 */
export default function BaseParametersWorkstation() {
  const items = [
    { key: 'characteristics', label: '扩展属性', children: <CharacteristicsPage /> },
    { key: 'units-of-measure', label: '计量单位', children: <UnitsOfMeasurePage /> },
  ];
  return (
    <AgCrudToolbarPortalContext.Provider value={{ targetSelector: '#ag-crud-toolbar-portal' }}>
      <CapsuleTabs items={items} />
    </AgCrudToolbarPortalContext.Provider>
  );
}
