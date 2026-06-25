import EquipmentsPage from '@/components/pages/EquipmentsPage';
import ItemsPage from '@/components/pages/ItemsPage';
import OperationsPage from '@/components/pages/OperationsPage';
import UnitConversionsPage from '@/components/pages/UnitConversionsPage';
import UnitsOfMeasurePage from '@/components/pages/UnitsOfMeasurePage';
import WorkCentersPage from '@/components/pages/WorkCentersPage';
import { AgCrudToolbarPortalContext, CapsuleTabs } from '@pane/web-core';

import { AttributeConfigClient } from '../../attribute-config/components/AttributeConfigClient';

import styles from './PlatformMdmWorkstation.module.css';

interface PlatformMdmWorkstationProps {
  /** 默认激活的 Tab key，用于从旧路由 /attribute-config 直接进入属性配置页签 */
  defaultActiveKey?: string;
}

/**
 * PlatformMdmWorkstation（平台 MDM 主数据工作台）
 *
 * 复用租户端 ProductDataWorkstation 的 Tab（页签）结构：
 * - Tab：物料 / 工序 / 工作中心 / 设备 / 计量单位 / 计量单位换算 / 属性配置
 *
 * 业务背景：
 * 行业数据包模块改为「共享数据 + 行业过滤 + 权限隔离」模式后，
 * 平台需要一个统一入口管理跨租户共享的主数据骨架。
 *
 * 与 ProductDataWorkstation 的差异：
 * - 不包含 BOM（Bill of Materials，物料清单）Tab —— BOM 由租户自治
 * - 「物料分类」Tab 内嵌 ItemsPage，并强制进入平台分类配置模式
 * - 新增「属性配置」Tab，提供对象视角的属性关联配置统一入口
 */
export default function PlatformMdmWorkstation({ defaultActiveKey = 'items' }: PlatformMdmWorkstationProps) {
  const items = [
    { key: 'items', label: '物料分类', children: <ItemsPage mode="platform" /> },
    { key: 'operations', label: '工序', children: <OperationsPage /> },
    { key: 'work-centers', label: '工作中心', children: <WorkCentersPage /> },
    { key: 'equipments', label: '设备', children: <EquipmentsPage /> },
    { key: 'units-of-measure', label: '计量单位', children: <UnitsOfMeasurePage /> },
    { key: 'unit-conversions', label: '计量单位换算', children: <UnitConversionsPage /> },
    { key: 'attribute-config', label: '元数据设计器', children: <AttributeConfigClient /> },
  ];

  return (
    <div className={styles.workstationContainer}>
      <AgCrudToolbarPortalContext.Provider value={{ targetSelector: '#ag-crud-toolbar-portal' }}>
        <CapsuleTabs items={items} defaultActiveKey={defaultActiveKey} />
      </AgCrudToolbarPortalContext.Provider>
    </div>
  );
}
