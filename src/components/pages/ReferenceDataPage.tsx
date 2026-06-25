import { PageTabs } from '@pane/web-core';
import React from 'react';

import QualityDefectTypesPage from './QualityDefectTypesPage';
import styles from './ReferenceDataPage.module.css';
import UnitsOfMeasurePage from './UnitsOfMeasurePage';
import WarehouseTypesPage from './WarehouseTypesPage';

/**
 * 基础参考数据 — 管理全局通用基础数据
 *
 * 建模四分法之三：统一管理计量单位、仓库类型、质量缺陷类型等参考数据。
 */
const ReferenceDataPage: React.FC = () => (
  <div className={styles.flexCol}>
    <PageTabs
      defaultActiveKey="units-of-measure"
      items={[
        { key: 'units-of-measure', label: '计量单位', children: <UnitsOfMeasurePage /> },
        { key: 'warehouse-types', label: '仓库类型', children: <WarehouseTypesPage /> },
        { key: 'quality-defect-types', label: '质量缺陷类型', children: <QualityDefectTypesPage /> },
      ]}
    />
  </div>
);

export default ReferenceDataPage;
