
import { designTokens as dt } from '@pane/web-core/styles/design-tokens';
import React from 'react';

interface EditorCardProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export const EDITOR_CARD_STYLE: React.CSSProperties = {
  border: `1px solid ${dt.borderSubtle}`,
  borderRadius: dt.borderRadius,
  overflow: 'hidden',
};

export const EDITOR_SECTION_STYLE: React.CSSProperties = {
  padding: '8px 12px',
  background: dt.layer01,
  borderBottom: `1px solid ${dt.borderSubtle}`,
};

export const EDITOR_FOOTER_STYLE: React.CSSProperties = {
  padding: '4px 12px',
};

export const EDITOR_ERROR_FOOTER_STYLE: React.CSSProperties = {
  padding: '4px 12px',
  background: dt.supportErrorBg,
};

export function EditorCard({ children, style }: EditorCardProps) {
  return <div style={{ ...EDITOR_CARD_STYLE, ...style }}>{children}</div>;
}
