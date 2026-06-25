import { AgGridCrudPage, PaneCard, Tag, useIsPlatformUser } from '@pane/web-core';
import { UNIT_OF_MEASURE_META } from '@pane-mdg/shared';
import React, { useMemo } from 'react';

import { useEntityActions } from '../shared/useEntityActions';

import styles from './UnitsOfMeasurePage.module.css';

/** unitGroup 中英文映射 */
const UNIT_GROUP_LABELS: Record<string, string> = {
  weight: '重量',
  length: '长度',
  area: '面积',
  volume: '体积',
  quantity: '数量',
  time: '时间',
  temperature: '温度',
  pressure: '压力',
  density: '密度',
  surface_density: '面密度',
  ratio: '比率',
  coefficient: '系数',
  heat_transfer: '传热',
  acoustic: '声学',
  frequency: '频率',
  speed: '速度',
  power: '功率',
  energy: '能量',
  angle: '角度',
  combination: '组合',
  packaging: '包装',
};

const UnitsOfMeasurePage: React.FC = () => {
  const isPlatformUser = useIsPlatformUser();

  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/units-of-measure',
    entityLabel: '计量单位',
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
            meta={UNIT_OF_MEASURE_META}
            columnOverrides={{
              unitGroup: {
                cellRenderer: ({ value }: { value: string }) => {
                  if (!value) return <span className={styles.text_placeholder}>—</span>;
                  return <Tag className={styles.roundedvar___border_radius}>{UNIT_GROUP_LABELS[value] ?? value}</Tag>;
                },
              },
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

export default UnitsOfMeasurePage;
