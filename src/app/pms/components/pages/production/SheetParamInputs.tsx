import { InputNumber, Switch } from 'antd';
import React from 'react';

import { SIDES, SIDE_LABELS } from './OptimizationParamsPage';
import styles from './SheetParamInputs.module.css';
import { designTokens } from '@pane/web-core';


export interface SheetParamInputsProps {
  edgeTrim?: number[];
  edgeTrimFourSides: boolean;
  snapMargin?: number;
  onEdgeTrimChange: (v: number[]) => void;
  onEdgeTrimFourSidesChange: (v: boolean) => void;
  onSnapMarginChange: (v: number | null) => void;
}

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  color: designTokens.textPlaceholder,
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

const inputStyle: React.CSSProperties = {
  width: 48,
  fontSize: 11,
};

const sideLabelStyle: React.CSSProperties = {
  fontSize: 10,
  color: designTokens.textPlaceholder,
  whiteSpace: 'nowrap',
};

export default function SheetParamInputs({
  edgeTrim = [0, 0, 0, 0],
  edgeTrimFourSides,
  snapMargin,
  onEdgeTrimChange,
  onEdgeTrimFourSidesChange,
  onSnapMarginChange,
}: SheetParamInputsProps) {
  return (
    <span className={styles.inlineFlex}>
      {/* 修边量 */}
      <span style={labelStyle}>修边量</span>
      <Switch
        size="small"
        checked={edgeTrimFourSides}
        onChange={onEdgeTrimFourSidesChange}
      />
      {edgeTrimFourSides ? (
        <>
          {SIDES.map((side, idx) => (
            <span key={side} className={styles.inlineFlex2}>
              <span style={sideLabelStyle}>{SIDE_LABELS[side]}</span>
              <InputNumber
                size="small"
                style={inputStyle}
                min={0}
                value={edgeTrim[idx] ?? 0}
                onChange={(v) => {
                  const next = [...edgeTrim];
                  next[idx] = v ?? 0;
                  onEdgeTrimChange(next);
                }}
              />
            </span>
          ))}
        </>
      ) : (
        <InputNumber
          size="small"
          style={inputStyle}
          min={0}
          value={edgeTrim[0]}
          onChange={(v) => {
            const val = v ?? 0;
            onEdgeTrimChange([val, val, val, val]);
          }}
        />
      )}

      {/* 掰边量 */}
      <span style={labelStyle}>掰边量</span>
      <InputNumber
        size="small"
        style={inputStyle}
        min={0}
        value={snapMargin ?? 0}
        onChange={(v) => onSnapMarginChange(v)}
      />
    </span>
  );
}
