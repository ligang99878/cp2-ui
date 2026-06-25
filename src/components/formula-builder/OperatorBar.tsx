import { Space, designTokens } from '@pane/web-core';
import { Button, InputNumber, Select } from 'antd';
import React, { useState } from 'react';

import styles from './OperatorBar.module.css';
import type { FormulaToken } from './types';


const FUNCTIONS = [
  { label: 'ROUND(x, n) 四舍五入', value: 'ROUND' },
  { label: 'ABS(x) 绝对值', value: 'ABS' },
  { label: 'IF(条件, 是, 否) 条件判断', value: 'IF' },
  { label: 'MAX(a, b) 最大值', value: 'MAX' },
  { label: 'MIN(a, b) 最小值', value: 'MIN' },
  { label: 'CEIL(x) 向上取整', value: 'CEIL' },
  { label: 'FLOOR(x) 向下取整', value: 'FLOOR' },
];

interface Props {
  onInsert: (token: FormulaToken) => void;
  disabled?: boolean;
}

export function OperatorBar({ onInsert, disabled }: Props) {
  const [numValue, setNumValue] = useState<number | null>(null);

  const insertOp = (value: '+' | '-' | '*' | '/') => {
    onInsert({ kind: 'operator', value });
  };

  const insertNum = () => {
    if (numValue === null) return;
    onInsert({ kind: 'number', value: numValue, raw: String(numValue) });
    setNumValue(null);
  };

  const opBtnStyle = {
    minWidth: 36,
    fontFamily: 'monospace',
    fontWeight: 700,
    fontSize: designTokens.fontSizeBodyLg,
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, flexWrap: 'wrap' }}>
      <Space.Compact>
        <Button disabled={disabled} style={opBtnStyle} onClick={() => insertOp('+')}>+</Button>
        <Button disabled={disabled} style={opBtnStyle} onClick={() => insertOp('-')}>-</Button>
        <Button disabled={disabled} style={opBtnStyle} onClick={() => insertOp('*')}>&times;</Button>
        <Button disabled={disabled} style={opBtnStyle} onClick={() => insertOp('/')}>&divide;</Button>
      </Space.Compact>

      <Space.Compact>
        <Button disabled={disabled} style={{ ...opBtnStyle, fontSize: designTokens.fontSizeBody }} onClick={() => onInsert({ kind: 'paren', value: '(' })}>(</Button>
        <Button disabled={disabled} style={{ ...opBtnStyle, fontSize: designTokens.fontSizeBody }} onClick={() => onInsert({ kind: 'paren', value: ')' })}>)</Button>
      </Space.Compact>

      <Button
        size="small"
        disabled={disabled}
        onClick={() => onInsert({ kind: 'comma' })}
        style={{ fontSize: designTokens.fontSizeCaption }}
      >
        逗号
      </Button>

      <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, borderLeft: '1px solid designTokens.layer01', paddingLeft: designTokens.spacing03 }}>
        <InputNumber
          size="small"
          placeholder="数字"
          value={numValue}
          onChange={setNumValue}
          disabled={disabled}
          className={styles.w90}
          onPressEnter={insertNum}
        />
        <Button size="small" type="primary" ghost disabled={disabled || numValue === null} onClick={insertNum}>
          插入
        </Button>
      </div>

      <Select
        size="small"
        placeholder="函数"
        className={styles.w180}
        value={undefined}
        disabled={disabled}
        options={FUNCTIONS}
        onSelect={(fn) => {
          if (fn) {
            onInsert({ kind: 'function', name: fn });
            onInsert({ kind: 'paren', value: '(' });
          }
        }}
      />
    </div>
  );
}
