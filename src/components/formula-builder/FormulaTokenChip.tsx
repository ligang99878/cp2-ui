
import React from 'react';

import type { FormulaToken } from './types';
import { designTokens } from '@pane/web-core';

const COLORS: Record<FormulaToken['kind'], { bg: string; color: string; border: string }> = {
  field: { bg: designTokens.blue10, color: designTokens.interactiveActive, border: designTokens.blue30 },
  operator: { bg: designTokens.layer01, color: designTokens.textSecondary, border: designTokens.borderDefault },
  number: { bg: designTokens.supportSuccessBg, color: designTokens.supportSuccess, border: designTokens.supportSuccess },
  function: { bg: designTokens.supportInfoBg, color: designTokens.linkPrimaryHover, border: designTokens.supportInfoBg },
  paren: { bg: designTokens.background, color: designTokens.textHelper, border: designTokens.borderDefault },
  comma: { bg: 'transparent', color: designTokens.textHelper, border: 'transparent' },
};

interface Props {
  token: FormulaToken;
  selected: boolean;
  onClick: () => void;
  onDoubleClick?: () => void;
}

export function FormulaTokenChip({ token, selected, onClick, onDoubleClick }: Props) {
  const style = COLORS[token.kind];

  let display: string;
  switch (token.kind) {
    case 'field':
      display = token.unit ? `${token.label}(${token.unit})` : token.label;
      break;
    case 'operator':
      display = { '+': '+', '-': '-', '*': '\u00d7', '/': '\u00f7' }[token.value];
      break;
    case 'number':
      display = token.raw;
      break;
    case 'function':
      display = `${token.name}(`;
      break;
    case 'paren':
      display = token.value;
      break;
    case 'comma':
      display = ',';
      break;
  }

  return (
    <span
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: token.kind === 'comma' ? '0 2px' : '2px 8px',
        margin: '2px 1px',
        borderRadius: 0,
        fontSize: token.kind === 'operator' || token.kind === 'paren' ? 14 : 12,
        fontWeight: token.kind === 'operator' ? 600 : 400,
        fontFamily: token.kind === 'number' || token.kind === 'operator' ? 'monospace' : 'inherit',
        background: style.bg,
        color: style.color,
        border: `1px solid ${selected ? designTokens.interactive : style.border}`,
        boxShadow: selected ? '0 0 0 2px rgba(22,119,255,0.2)' : 'none',
        cursor: 'pointer',
        userSelect: 'none',
        lineHeight: designTokens.lineHeightBody,
      }}
    >
      {display}
    </span>
  );
}
