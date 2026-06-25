'use client';

import React from 'react';
import { Tabs } from 'antd';

export interface PageTabItem {
  key: string;
  label: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
}

export interface PageTabsProps {
  items: PageTabItem[];
  defaultActiveKey?: string;
  activeKey?: string;
  onChange?: (key: string) => void;
  style?: React.CSSProperties;
  className?: string;
}

export function PageTabs({
  items,
  defaultActiveKey,
  activeKey,
  onChange,
  style,
  className,
}: PageTabsProps) {
  const mergedClassName = ['standard-page-tabs', className].filter(Boolean).join(' ');

  return (
    <Tabs
      activeKey={activeKey}
      defaultActiveKey={defaultActiveKey}
      onChange={onChange}
      style={{ flex: 1, minHeight: 0, ...style }}
      className={mergedClassName}
      items={items.map((item) => ({
        key: item.key,
        label: item.label,
        children: item.children,
        disabled: item.disabled,
      }))}
    />
  );
}
