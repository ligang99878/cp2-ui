import { designTokens as dt, useSiteConfig } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Empty, Spin } from 'antd';
import React from 'react';

import NavigableLink from '../shared/NavigableLink';

interface ReverseCharacteristicReferencesPanelProps {
  /** 目标扩展属性 ID；为空时不发起请求 */
  characteristicId?: string;
}

/**
 * 反向引用面板：展示「哪些物料使用了该扩展属性」(关系可见化 R4-3)
 *
 * 从 CharacteristicsPage.tsx 拆分而来（原 ItemsUsingCharacteristic 子组件）。
 */
const ReverseCharacteristicReferencesPanel: React.FC<ReverseCharacteristicReferencesPanelProps> = ({ characteristicId }) => {
  const { apiClient } = useSiteConfig();

  const { data, isLoading } = useQuery({
    queryKey: ['itemCharacteristics', '__by_char__', characteristicId],
    queryFn: async () => {
      const resp = await apiClient.get('/api/char-bindings/by-characteristic', { params: { characteristicId } });
      const list: Array<{ id: string; instanceId: string; instance?: { id: string; code: string; displayName: string } }> = Array.isArray(resp.data) ? resp.data : resp.data?.data ?? [];
      return list;
    },
    enabled: !!characteristicId,
  });

  if (isLoading) return <Spin size="small" />;
  if (!data || data.length === 0) return <Empty description="暂无物料使用该属性" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: dt.spacing03 }} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: dt.spacing02 }}>
      {data.map((ic) => (
        <div key={ic.id} style={{ padding: '4px 8px', borderRadius: dt.borderRadius, border: `1px solid ${dt.borderSubtle}` }}>
          {ic.instance ? (
            <NavigableLink
              tabKey={`item:detail:${ic.instance.id}`}
              tabLabel={`物料: ${ic.instance.displayName || ic.instance.code}`}
              componentKey="ItemDetailPage"
              params={{ id: ic.instance.id }}
            >
              {ic.instance.displayName || ic.instance.code} ({ic.instance.code})
            </NavigableLink>
          ) : (
            <span style={{ color: dt.textPlaceholder }}>{ic.instanceId}</span>
          )}
        </div>
      ))}
    </div>
  );
};

export default ReverseCharacteristicReferencesPanel;
