import { Spin, Tag, designTokens } from '@pane/web-core';
import { Typography } from 'antd';
import React from 'react';

import type { BomListItem } from './use-computation';

const { Text } = Typography;

interface BomSelectorProps {
  boms: BomListItem[] | undefined;
  loading: boolean;
  selectedBomId: string | null;
  onChange: (bomId: string | null) => void;
}

export default function BomSelector({ boms, loading, selectedBomId, onChange }: BomSelectorProps) {
  if (loading) return <Spin size="small" />;

  return (
    <div style={{ display: 'flex', gap: designTokens.spacing03, flexWrap: 'wrap', alignItems: 'center' }}>
      {(boms ?? []).map((bom) => {
        const selected = bom.id === selectedBomId;
        return (
          <Tag
            key={bom.id}
            color={selected ? 'blue' : undefined}
            onClick={() => onChange(selected ? null : bom.id)}
            style={{
              cursor: 'pointer',
              fontSize: designTokens.fontSizeCaption,
              marginInlineEnd: 0,
              userSelect: 'none',
              transition: 'all 0.15s',
              ...(selected ? { fontWeight: designTokens.fontWeightMedium } : { background: designTokens.layer01 }),
            }}
          >
            {bom.code} — {bom.name}
            {bom.bomType === 'CONFIGURABLE' && (
              <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, marginLeft: designTokens.spacing02 }}>配置型</Text>
            )}
          </Tag>
        );
      })}
    </div>
  );
}
