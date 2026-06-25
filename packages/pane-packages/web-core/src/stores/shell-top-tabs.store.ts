'use client';

import type { ReactNode } from 'react';
import { create } from 'zustand';

export interface ShellTopTabItem {
  key: string;
  label: ReactNode;
  disabled?: boolean;
}

interface ShellTopTabsConfig {
  items: ShellTopTabItem[];
  activeKey?: string;
  onChange?: (key: string) => void;
}

interface ShellTopTabsState extends ShellTopTabsConfig {
  sourceId: string | null;
  setTabs: (sourceId: string, config: ShellTopTabsConfig) => void;
  clearTabs: (sourceId: string) => void;
  activateTab: (key: string) => void;
}

export const useShellTopTabsStore = create<ShellTopTabsState>()((set, get) => ({
  sourceId: null,
  items: [],
  activeKey: undefined,
  onChange: undefined,
  setTabs: (sourceId, config) => {
    set({
      sourceId,
      items: config.items,
      activeKey: config.activeKey,
      onChange: config.onChange,
    });
  },
  clearTabs: (sourceId) => {
    if (get().sourceId !== sourceId) return;
    set({
      sourceId: null,
      items: [],
      activeKey: undefined,
      onChange: undefined,
    });
  },
  activateTab: (key) => {
    const { onChange } = get();
    set({ activeKey: key });
    onChange?.(key);
  },
}));
