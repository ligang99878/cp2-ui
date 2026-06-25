import EquipmentsPage from '../../../../components/pages/EquipmentsPage';
import OperationsPage from '../../../../components/pages/OperationsPage';
import WorkCentersPage from '../../../../components/pages/WorkCentersPage';
import { AgCrudToolbarPortalContext, CapsuleTabs } from '@pane/web-core';

/**
 * ManufacturingResourcesWorkstation（生产定义工作台）
 * Tabs: 工序 | 工作中心 | 设备
 *
 * 使用 TabsFullHeight wrapper 让 Tabs 链路全部 flex 撑满，避免子页面高度塌陷。
 */
export default function ManufacturingResourcesWorkstation() {
  const items = [
    { key: 'operations', label: '工序', children: <OperationsPage /> },
    { key: 'work-centers', label: '工作中心', children: <WorkCentersPage /> },
    { key: 'equipments', label: '设备', children: <EquipmentsPage /> },
  ];

  return (
    <AgCrudToolbarPortalContext.Provider value={{ targetSelector: '#ag-crud-toolbar-portal' }}>
      <CapsuleTabs items={items} />
    </AgCrudToolbarPortalContext.Provider>
  );
}
