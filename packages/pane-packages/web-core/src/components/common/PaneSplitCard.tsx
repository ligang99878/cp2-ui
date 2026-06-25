'use client';

import React from 'react';

import { PaneCard, type PaneCardProps } from './PaneCard';

export interface PaneSplitCardProps extends Omit<PaneCardProps, 'children' | 'preset' | 'content'> {
  nav: React.ReactNode;
  content: React.ReactNode;
  navClassName?: string;
  contentClassName?: string;
  navStyle?: React.CSSProperties;
  contentStyle?: React.CSSProperties;
}

export function PaneSplitCard({
  nav,
  content,
  className,
  navClassName,
  contentClassName,
  navStyle,
  contentStyle,
  styles,
  ...rest
}: PaneSplitCardProps) {
  return (
    <PaneCard
      {...rest}
      preset="FLUSH"
      className={`pane-split-card${className ? ` ${className}` : ''}`}
      styles={{
        ...styles,
        body: {
          display: 'flex',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          ...styles?.body,
        },
      }}
    >
      <div className="pane-split-card__layout">
        <section className={`pane-split-card__nav${navClassName ? ` ${navClassName}` : ''}`} style={navStyle}>
          {nav}
        </section>
        <section className={`pane-split-card__content${contentClassName ? ` ${contentClassName}` : ''}`} style={contentStyle}>
          {content}
        </section>
      </div>
    </PaneCard>
  );
}
