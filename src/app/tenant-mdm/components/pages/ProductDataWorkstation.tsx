import { AgCrudToolbarPortalContext, CapsuleTabs, useTenantCode } from '@pane/web-core';
import { Modal, Typography } from 'antd';

import './ProductDataWorkstation.css';
import BusinessPartnersPage from '../../../../components/pages/BusinessPartnersPage';
import EquipmentsPage from '../../../../components/pages/EquipmentsPage';
import ItemsPage from '../../../../components/pages/ItemsPage';
import OperationsPage from '../../../../components/pages/OperationsPage';
import WorkCentersPage from '../../../../components/pages/WorkCentersPage';

import BomManagementPage from '@/components/pages/BomManagementPage';
import AttributeConfigPanel from '@/components/characteristics/AttributeConfigPanel';
import UnitConversionsPage from '@/components/pages/UnitConversionsPage';
import UnitsOfMeasurePage from '@/components/pages/UnitsOfMeasurePage';
import { useSkeletonAcknowledgementMutation } from '@/hooks/pages/useTenantQueries';

/**
 * ProductDataWorkstation（租户产品数据工作台）
 * Tabs: 物料 | BOM | 工序 | 工作中心 | 设备
 *
 * 平台只提供数据包，租户自治：租户在自有数据上拥有完整 CRUD 权限。
 *
 * 首次进入提示：租户创建时后端已自动执行 seedTenant() 完成骨架数据激活，
 * 此处通过 Modal 向租户管理员告知（acknowledge），仅作为仪式感提示，不阻断数据写入。
 */
export default function ProductDataWorkstation() {
  const tenantCode = useTenantCode();
  const { isAcknowledged, isLoading, acknowledge, isAcknowledging } =
    useSkeletonAcknowledgementMutation(tenantCode);

  const items = [
    { key: 'items', label: '物料', children: <ItemsPage mode="tenant" /> },
    { key: 'bom', label: 'BOM模板', children: <AttributeConfigPanel visibleObjectCodes={['BomTemplate']} createEndpoint="/api/bom-templates/characteristics/simple" /> },
    { key: 'operations', label: '工序', children: <OperationsPage /> },
    { key: 'work-centers', label: '工作中心', children: <WorkCentersPage /> },
    { key: 'equipments', label: '设备', children: <EquipmentsPage /> },
    { key: 'units-of-measure', label: '计量单位', children: <UnitsOfMeasurePage /> },
    { key: 'unit-conversions', label: '计量单位换算', children: <UnitConversionsPage /> },
    { key: 'business-partners', label: '业务伙伴', children: <BusinessPartnersPage /> },
  ];

  // 仅在租户上下文下、加载完成且未确认时弹出
  const showAcknowledgement = !!tenantCode && !isLoading && !isAcknowledged;

  return (
    <div className="workstation-container">
      <AgCrudToolbarPortalContext.Provider value={{ targetSelector: '#ag-crud-toolbar-portal' }}>
        <CapsuleTabs items={items} />
      </AgCrudToolbarPortalContext.Provider>
      <Modal
        open={showAcknowledgement}
        title="行业基础数据已就绪"
        closable={false}
        centered
        mask={{ closable: false }}
        keyboard={false}
        okText="我知道了"
        cancelButtonProps={{ style: { display: 'none' } }}
        confirmLoading={isAcknowledging}
        onOk={() => acknowledge()}
      >
        <Typography.Paragraph>
          系统已为您的租户预置了行业标准基础数据，包括：
        </Typography.Paragraph>
        <ul>
          <li>计量单位与换算关系</li>
          <li>物料分类体系</li>
          <li>工序类型体系</li>
          <li>扩展属性及分类绑定</li>
        </ul>
        <Typography.Paragraph>
          这些数据为您的主数据管理提供了基础框架，您可以在各模块中查看和使用。
        </Typography.Paragraph>
      </Modal>
    </div>
  );
}
