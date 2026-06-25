/**
 * PaneCard — 全站标准容器卡片
 *
 * 纯 UI 容器：antd Card + 布局预设，不干扰内容。
 * preset 一键切换内边距/flex 布局，其余视觉由 antd theme 全局控制。
 * 透传 antd Card 所有 props，全站任何 Card 用法都可直接替换。
 *
 * @example
 * <PaneCard>                    // 默认 PANEL
 * <PaneCard preset="SIDEBAR">  // 侧边栏
 * <PaneCard preset="FLUSH">    // 无内边距
 * <PaneCard title="标题" extra={<Button>操作</Button>}> // 透传 antd Card props
 */

'use client';

import { Card, type CardProps } from 'antd';
import React from 'react';

import { PANE_CARD_BODY, type CardPresetKey } from '../../styles/pro-card-presets';

export type PaneCardPreset = CardPresetKey;

type PaneCardStyles = {
  body?: React.CSSProperties;
} & Record<string, React.CSSProperties | undefined>;

export interface PaneCardProps extends Omit<CardProps, 'styles'> {
  /** 布局预设，默认 PANEL */
  preset?: PaneCardPreset;
  /** 透传 antd Card styles，并合并标准 body preset */
  styles?: PaneCardStyles;
}

export function PaneCard({ preset = 'PANEL', styles, ...rest }: PaneCardProps) {
  return (
    <Card
      {...rest}
      styles={{
        ...styles,
        body: {
          ...PANE_CARD_BODY[preset],
          ...styles?.body,
        },
      }}
    />
  );
}
