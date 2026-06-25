'use client';

import React from 'react';

import type { TabsProps } from 'antd';

import { useShellTopTabsStore } from '../../stores/shell-top-tabs.store';
import styles from './capsule-tabs.module.css';

export interface CapsuleTabItem {
  key: string;
  label: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
}

export interface CapsuleTabsProps {
  items: CapsuleTabItem[];
  defaultActiveKey?: string;
  activeKey?: string;
  onChange?: (key: string) => void;
  /** 额外传递给 antd Tabs 的 props */
  tabsProps?: Omit<TabsProps, 'items' | 'activeKey' | 'defaultActiveKey' | 'onChange' | 'className'>;
}

function resolveActiveKey(items: CapsuleTabItem[], preferredKey?: string) {
  if (preferredKey && items.some((item) => item.key === preferredKey)) {
    return preferredKey;
  }
  return items[0]?.key;
}

/**
 * CapsuleTabs — 壳层顶部标签的内容协调器
 *
 * 内置功能：
 * - 向 DashboardLayout 的 ShellTopTabs 登记顶部 TAB 导航数据
 * - 仅在当前位置渲染当前激活 TAB 的内容
 * - 支持受控 / 非受控 activeKey
 *
 * 用法：
 * ```tsx
 * <CapsuleTabs items={[{ key: 'main', label: '页面名', children: <Content /> }]} />
 * ```
 */
export function CapsuleTabs({
  items,
  defaultActiveKey,
  activeKey,
  onChange,
}: CapsuleTabsProps) {
  const sourceId = React.useId();
  const setShellTabs = useShellTopTabsStore((state) => state.setTabs);
  const clearShellTabs = useShellTopTabsStore((state) => state.clearTabs);
  const [internalActiveKey, setInternalActiveKey] = React.useState(() =>
    resolveActiveKey(items, defaultActiveKey),
  );

  const isControlled = activeKey != null;
  const currentActiveKey = resolveActiveKey(items, isControlled ? activeKey : internalActiveKey);
  const activeItem = items.find((item) => item.key === currentActiveKey);

  React.useEffect(() => {
    if (!isControlled && currentActiveKey !== internalActiveKey) {
      setInternalActiveKey(currentActiveKey);
    }
  }, [currentActiveKey, internalActiveKey, isControlled]);

  const handleChange = React.useCallback(
    (key: string) => {
      if (!isControlled) {
        setInternalActiveKey(key);
      }
      onChange?.(key);
    },
    [isControlled, onChange],
  );

  const shellItems = React.useMemo(
    () => items.map((item) => ({ key: item.key, label: item.label, disabled: item.disabled })),
    [items],
  );

  React.useEffect(() => {
    setShellTabs(sourceId, {
      items: shellItems,
      activeKey: currentActiveKey,
      onChange: handleChange,
    });

    return () => {
      clearShellTabs(sourceId);
    };
  }, [clearShellTabs, currentActiveKey, handleChange, setShellTabs, shellItems, sourceId]);

  return (
    <div className={styles.wrapper}>
      <div className={styles.shellContent}>{activeItem?.children}</div>
    </div>
  );
}
