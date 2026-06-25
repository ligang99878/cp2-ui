import { AgGridCrudPage, PaneCard, Tag, useIsPlatformUser } from '@pane/web-core';
import { UNIT_CONVERSION_META } from '@pane-mdg/shared';
import React, { useMemo } from 'react';

import { useEntityActions } from '../shared/useEntityActions';

const UnitConversionsPage: React.FC = () => {
  const isPlatformUser = useIsPlatformUser();

  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/unit-conversions',
    entityLabel: '单位换算',
  });

  const filteredActions = useMemo(() => {
    if (isPlatformUser) return allActions;
    // 租户模式：仅保留启用/停用
    return allActions.filter((a) => a.key === 'toggle-active');
  }, [allActions, isPlatformUser]);

  const searchParams = useMemo(() => ({ _r: refreshTrigger }), [refreshTrigger]);

  return (
    <div className="page-panels-layout">
      <PaneCard preset="PANEL" className="panel-content">
        {/* ── Toolbar Portal: 操作按钮渲染目标 ── */}
        <div id='ag-crud-toolbar-portal' className='panel-content-toolbar' />

        <AgGridCrudPage
            meta={UNIT_CONVERSION_META}
            columnOverrides={{
              isActive: {
                cellRenderer: ({ value }: { value: boolean }) =>
                  value ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
              },
            }}
            actions={filteredActions}
            extraSearchParams={searchParams}
          />
      </PaneCard>
      {modalElements}
    </div>
  );
};

export default UnitConversionsPage;
