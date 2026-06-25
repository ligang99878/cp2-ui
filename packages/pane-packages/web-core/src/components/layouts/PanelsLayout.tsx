'use client';

import React from 'react';

import { designTokens } from '../../styles/design-tokens';

// ── Types ────────────────────────────────────────────────────────

export interface PanelsLayoutProps {
  children: React.ReactNode;
  className?: string;
}

export interface SidebarProps {
  children: React.ReactNode;
  width?: number | string;
  className?: string;
}

export interface ContentProps {
  children: React.ReactNode;
  className?: string;
}

export interface PanelHeadProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}

export interface PanelBodyProps {
  children: React.ReactNode;
  className?: string;
}

export interface PanelFooterProps {
  children: React.ReactNode;
  className?: string;
}

export interface HeaderBarProps {
  children: React.ReactNode;
  className?: string;
}

// ── Sub-components ───────────────────────────────────────────────

const PANEL_PADDING = `${designTokens.spacing05}px ${designTokens.spacing06}px`;

function Sidebar({ children, width, className }: SidebarProps) {
  const style: React.CSSProperties = {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    borderRight: '1px solid var(--ant-color-border-secondary, #f0f0f0)',
    overflow: 'hidden',
    ...(width != null ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
  };

  return (
    <aside style={style} className={className} aria-label="侧边面板">
      {children}
    </aside>
  );
}

function Content({ children, className }: ContentProps) {
  return (
    <main
      style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
      className={className}
    >
      {children}
    </main>
  );
}

// ── PanelsLayout (compound component) ────────────────────────────

function PanelsLayoutRoot({ children, className }: PanelsLayoutProps) {
  return (
    <div
      style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}
      className={className}
    >
      {children}
    </div>
  );
}

export const PanelsLayout = Object.assign(PanelsLayoutRoot, {
  Sidebar,
  Content,
});

// ── Panel Sections ───────────────────────────────────────────────

export function PanelHead({ title, description, className }: PanelHeadProps) {
  return (
    <div
      style={{
        padding: PANEL_PADDING,
        borderBottom: '1px solid var(--ant-color-border-secondary, #f0f0f0)',
        flexShrink: 0,
      }}
      className={className}
    >
      {title && (
        <div role="heading" aria-level={2} style={{ fontWeight: 500, fontSize: 14 }}>{title}</div>
      )}
      {description && (
        <div style={{ fontSize: 12, color: 'var(--ant-color-text-secondary, #8c8c8c)', marginTop: 2 }}>
          {description}
        </div>
      )}
    </div>
  );
}

export function PanelBody({ children, className }: PanelBodyProps) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: PANEL_PADDING }} className={className}>
      {children}
    </div>
  );
}

export function PanelFooter({ children, className }: PanelFooterProps) {
  return (
    <div
      style={{
        padding: PANEL_PADDING,
        borderTop: '1px solid var(--ant-color-border-secondary, #f0f0f0)',
        flexShrink: 0,
      }}
      className={className}
    >
      {children}
    </div>
  );
}

export function HeaderBar({ children, className }: HeaderBarProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: PANEL_PADDING,
        borderBottom: '1px solid var(--ant-color-border-secondary, #f0f0f0)',
        flexShrink: 0,
      }}
      className={className}
    >
      {children}
    </div>
  );
}
