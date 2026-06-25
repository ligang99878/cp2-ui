import { AgGridCrudPage, Tag } from '@pane/web-core';
import { WAREHOUSE_TYPE_META } from '@pane-mdg/shared';
import React from 'react';

import styles from './WarehouseTypesPage.module.css';

const WarehouseTypesPage: React.FC = () => {
  return (
    <div className="page-panels-layout">
      <div className={styles.flexCol}>
        <AgGridCrudPage
          meta={WAREHOUSE_TYPE_META}
          columnOverrides={{
            isActive: {
              cellRenderer: ({ value }: { value: boolean }) =>
                value ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
            },
          }}
        />
      </div>
    </div>
  );
};

export default WarehouseTypesPage;
