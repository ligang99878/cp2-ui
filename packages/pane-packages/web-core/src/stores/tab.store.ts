'use client';

import { useRef, useMemo } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useSubAppPrefix } from '../context/SubAppPrefixContext';

export interface TabItem {
  key: string;
  label: string;
  componentKey: string;
  params?: Record<string, string>;
  closable?: boolean;
}

interface TabState {
  tabs: TabItem[];
  activeTabKey: string;
  /** Keys of tabs that have unsaved changes. Not persisted across sessions. */
  dirtyTabKeys: string[];
  openTab: (tab: TabItem) => void;
  closeTab: (key: string) => void;
  setActiveTab: (key: string) => void;
  updateTabLabel: (key: string, label: string) => void;
  closeOtherTabs: (key: string) => void;
  closeLeftTabs: (key: string) => void;
  closeRightTabs: (key: string) => void;
  closeAllTabs: () => void;
  markTabDirty: (key: string, dirty: boolean) => void;
}

/** Raw Zustand store — used by shell-level components (no prefix). */
export const useRawTabStore = create<TabState>()(
  persist(
    (set, get) => ({
      tabs: [],
      activeTabKey: '',
      dirtyTabKeys: [],

      openTab: (tab) => {
        const { tabs } = get();
        const existing = tabs.find((t) => t.key === tab.key);
        if (existing) {
          set({
            tabs: tabs.map((t) =>
              t.key === tab.key
                ? { ...t, label: tab.label, componentKey: tab.componentKey, params: tab.params, closable: tab.closable ?? t.closable }
                : t,
            ),
            activeTabKey: tab.key,
          });
        } else {
          set({
            tabs: [...tabs, { ...tab, closable: tab.closable ?? true }],
            activeTabKey: tab.key,
          });
        }
      },

      closeTab: (key) => {
        const { tabs, activeTabKey, dirtyTabKeys } = get();
        const idx = tabs.findIndex((t) => t.key === key);
        if (idx === -1) return;
        const newTabs = tabs.filter((t) => t.key !== key);
        const newDirtyKeys = dirtyTabKeys.filter((k) => k !== key);
        if (activeTabKey === key && newTabs.length > 0) {
          const nextIdx = Math.min(idx, newTabs.length - 1);
          set({ tabs: newTabs, activeTabKey: newTabs[nextIdx]!.key, dirtyTabKeys: newDirtyKeys });
        } else {
          set({
            tabs: newTabs,
            activeTabKey: newTabs.length > 0 ? activeTabKey : '',
            dirtyTabKeys: newDirtyKeys,
          });
        }
      },

      setActiveTab: (key) => set({ activeTabKey: key }),

      updateTabLabel: (key, label) => {
        const { tabs } = get();
        set({ tabs: tabs.map((t) => (t.key === key ? { ...t, label } : t)) });
      },

      closeOtherTabs: (key) => {
        const { tabs, dirtyTabKeys } = get();
        const newTabs = tabs.filter((t) => t.key === key || t.closable === false);
        const keptKeys = new Set(newTabs.map((t) => t.key));
        set({ tabs: newTabs, activeTabKey: key, dirtyTabKeys: dirtyTabKeys.filter((k) => keptKeys.has(k)) });
      },

      closeLeftTabs: (key) => {
        const { tabs, activeTabKey, dirtyTabKeys } = get();
        const idx = tabs.findIndex((t) => t.key === key);
        if (idx === -1) return;
        const newTabs = tabs.filter((t, i) => i >= idx || t.closable === false);
        const activeExists = newTabs.some((t) => t.key === activeTabKey);
        const keptKeys = new Set(newTabs.map((t) => t.key));
        set({
          tabs: newTabs,
          activeTabKey: activeExists ? activeTabKey : key,
          dirtyTabKeys: dirtyTabKeys.filter((k) => keptKeys.has(k)),
        });
      },

      closeRightTabs: (key) => {
        const { tabs, activeTabKey, dirtyTabKeys } = get();
        const idx = tabs.findIndex((t) => t.key === key);
        if (idx === -1) return;
        const newTabs = tabs.filter((t, i) => i <= idx || t.closable === false);
        const activeExists = newTabs.some((t) => t.key === activeTabKey);
        const keptKeys = new Set(newTabs.map((t) => t.key));
        set({
          tabs: newTabs,
          activeTabKey: activeExists ? activeTabKey : key,
          dirtyTabKeys: dirtyTabKeys.filter((k) => keptKeys.has(k)),
        });
      },

      closeAllTabs: () => {
        const { tabs } = get();
        const newTabs = tabs.filter((t) => t.closable === false);
        set({ tabs: newTabs, activeTabKey: newTabs.length > 0 ? newTabs[0]!.key : '', dirtyTabKeys: [] });
      },

      markTabDirty: (key, dirty) => {
        const { dirtyTabKeys } = get();
        const exists = dirtyTabKeys.includes(key);
        if (dirty === exists) return;
        set({
          dirtyTabKeys: dirty ? [...dirtyTabKeys, key] : dirtyTabKeys.filter((k) => k !== key),
        });
      },
    }),
    {
      name: 'tab-storage',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => {
        const { dirtyTabKeys: _, ...persisted } = state;
        return persisted as TabState;
      },
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<TabState> | undefined;
        if (!persisted) return currentState;
        // Deduplicate tabs on rehydration — prevents corrupted storage from causing duplicate React keys
        const rawTabs = persisted.tabs ?? currentState.tabs;
        const seen = new Set<string>();
        const dedupedTabs: TabItem[] = [];
        for (const tab of rawTabs) {
          if (!seen.has(tab.key)) {
            seen.add(tab.key);
            dedupedTabs.push(tab);
          }
        }
        return {
          ...currentState,
          ...persisted,
          tabs: dedupedTabs,
        };
      },
    },
  ),
);

/**
 * Context-aware tab store hook.
 * When used inside a SubAppPrefixProvider, automatically prefixes
 * key/componentKey in openTab, closeTab, setActiveTab, updateTabLabel.
 * When no prefix is set (standalone mode), delegates directly to the raw store.
 */
export function useTabStore<T>(selector: (state: TabState) => T): T {
  const prefix = useSubAppPrefix();

  // Create stable wrapper functions once per component instance.
  // They read the current prefix from a ref so they never change identity.
  const prefixRef = useRef(prefix);
  prefixRef.current = prefix;

  const wrappedActions = useRef<{
    openTab: TabState['openTab'];
    closeTab: TabState['closeTab'];
    setActiveTab: TabState['setActiveTab'];
    updateTabLabel: TabState['updateTabLabel'];
    closeOtherTabs: TabState['closeOtherTabs'];
    closeLeftTabs: TabState['closeLeftTabs'];
    closeRightTabs: TabState['closeRightTabs'];
    closeAllTabs: TabState['closeAllTabs'];
    markTabDirty: TabState['markTabDirty'];
  } | null>(null);

  if (!wrappedActions.current) {
    const addPrefix = (key: string) => {
      const p = prefixRef.current;
      return p ? `${p}/${key}` : key;
    };

    wrappedActions.current = {
      openTab: (tab) =>
        useRawTabStore.getState().openTab({
          ...tab,
          key: addPrefix(tab.key),
          componentKey: addPrefix(tab.componentKey),
        }),
      closeTab: (key) => useRawTabStore.getState().closeTab(addPrefix(key)),
      setActiveTab: (key) => useRawTabStore.getState().setActiveTab(addPrefix(key)),
      updateTabLabel: (key, label) =>
        useRawTabStore.getState().updateTabLabel(addPrefix(key), label),
      closeOtherTabs: (key) => useRawTabStore.getState().closeOtherTabs(addPrefix(key)),
      closeLeftTabs: (key) => useRawTabStore.getState().closeLeftTabs(addPrefix(key)),
      closeRightTabs: (key) => useRawTabStore.getState().closeRightTabs(addPrefix(key)),
      closeAllTabs: () => useRawTabStore.getState().closeAllTabs(),
      markTabDirty: (key, dirty) =>
        useRawTabStore.getState().markTabDirty(addPrefix(key), dirty),
    };
  }

  // When no prefix, use raw store directly — zero overhead
  const actions = wrappedActions.current;
  const patchedSelector = useMemo(() => {
    if (!prefix) return selector;
    return (state: TabState) =>
      selector({
        ...state,
        openTab: actions.openTab,
        closeTab: actions.closeTab,
        setActiveTab: actions.setActiveTab,
        updateTabLabel: actions.updateTabLabel,
        closeOtherTabs: actions.closeOtherTabs,
        closeLeftTabs: actions.closeLeftTabs,
        closeRightTabs: actions.closeRightTabs,
        closeAllTabs: actions.closeAllTabs,
        markTabDirty: actions.markTabDirty,
      });
  }, [prefix, selector]); // intentional: stable deps only

  return useRawTabStore(patchedSelector);
}
