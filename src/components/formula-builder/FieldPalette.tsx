import { Tag, designTokens } from '@pane/web-core';
import { Input, Typography } from 'antd';
import React, { useState } from 'react';

import styles from './FieldPalette.module.css';
import type { FieldGroup, FormulaToken } from './types';


const { Text } = Typography;

interface Props {
  fieldGroups: FieldGroup[];
  onInsert: (token: FormulaToken) => void;
  disabled?: boolean;
}

export function FieldPalette({ fieldGroups, onInsert, disabled }: Props) {
  const [search, setSearch] = useState('');

  const filteredGroups = fieldGroups.map((group) => ({
    ...group,
    fields: group.fields.filter(
      (f) => f.label.includes(search) || f.code.includes(search),
    ),
  })).filter((g) => g.fields.length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing03, height: '100%' }}>
      <Input
        size="small"
        placeholder="搜索字段..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        allowClear
        className={styles.shrink0}
      />

      <div className={styles.styled}>
        {filteredGroups.length === 0 && (
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>无可用字段</Text>
        )}
        {filteredGroups.map((group) => (
          <div key={group.name} style={{ marginBottom: designTokens.spacing04 }}>
            <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginBottom: designTokens.spacing02, fontWeight: designTokens.fontWeightMedium }}>
              {group.name}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: designTokens.spacing02 }}>
              {group.fields.map((field) => (
                <Tag
                  key={field.code}
                  color="blue"
                  style={{
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    margin: 0,
                    fontSize: designTokens.fontSizeCaption,
                    borderRadius: 0,
                    opacity: disabled ? 0.5 : 1,
                  }}
                  onClick={disabled ? undefined : () => {
                    onInsert({
                      kind: 'field',
                      code: field.code,
                      label: field.label,
                      unit: field.unit,
                    });
                  }}
                >
                  {field.label}
                  {field.unit && <span style={{ color: designTokens.textHelper, marginLeft: designTokens.spacing01 }}>({field.unit})</span>}
                </Tag>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
