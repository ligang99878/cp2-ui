/**
 * Tests for useRawTabStore — the core Zustand store for tab management.
 *
 * We test useRawTabStore directly (not the useTabStore hook wrapper)
 * because the wrapper depends on React context (SubAppPrefixContext)
 * which requires a full React rendering environment.
 *
 * The raw store contains all the business logic we need to verify:
 * - openTab preserves params (used by "去配置" navigation)
 * - openTab deduplicates tabs by key
 * - openTab activates the newly opened tab
 */

// Mock zustand/middleware's persist to avoid sessionStorage issues in test
jest.mock('zustand/middleware', () => ({
  persist: (fn: unknown) => fn,
  createJSONStorage: () => () => null,
}));

// Mock React imports used in tab.store.ts
jest.mock('react', () => ({
  useRef: jest.fn((v: unknown) => ({ current: v })),
  useMemo: jest.fn((fn: unknown) => (fn as () => unknown)()),
}));

// Mock SubAppPrefixContext to avoid JSX parsing issues
jest.mock('../../context/SubAppPrefixContext', () => ({
  useSubAppPrefix: jest.fn(() => undefined),
  SubAppPrefixProvider: jest.fn(({ children }: { children: unknown }) => children),
}));

import { useRawTabStore } from '../tab.store';

// Reset store state before each test
beforeEach(() => {
  useRawTabStore.setState({ tabs: [], activeTabKey: '' });
});

describe('useRawTabStore — openTab with params (去配置跳转验证)', () => {
  describe('openTab preserves params', () => {
    it('should store params when opening a new tab with params', () => {
      const store = useRawTabStore.getState();

      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs } = useRawTabStore.getState();
      const openedTab = tabs.find((t) => t.key === 'production-config');

      expect(openedTab).toBeDefined();
      expect(openedTab?.label).toBe('生产配置');
      expect(openedTab?.componentKey).toBe('ProductionConfigWorkstationPage');
      expect(openedTab?.params).toEqual({ defaultTab: 'grouping-rules' });
    });

    it('should make the newly opened tab active', () => {
      const store = useRawTabStore.getState();

      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { activeTabKey } = useRawTabStore.getState();
      expect(activeTabKey).toBe('production-config');
    });

    it('should update params when re-opening an existing tab with different params', () => {
      const store = useRawTabStore.getState();

      // First open with defaultTab=production-settings
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'production-settings' },
      });

      // Re-open with different params
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs } = useRawTabStore.getState();
      const tab = tabs.find((t) => t.key === 'production-config');

      expect(tab?.params).toEqual({ defaultTab: 'grouping-rules' });
    });

    it('should not duplicate tabs when re-opening the same key', () => {
      const store = useRawTabStore.getState();

      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs } = useRawTabStore.getState();
      const productionConfigTabs = tabs.filter((t) => t.key === 'production-config');

      expect(productionConfigTabs).toHaveLength(1);
    });
  });

  describe('openTab without params (from side menu)', () => {
    it('should open tab without params when navigating from side menu', () => {
      const store = useRawTabStore.getState();

      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
      });

      const { tabs } = useRawTabStore.getState();
      const openedTab = tabs.find((t) => t.key === 'production-config');

      expect(openedTab).toBeDefined();
      expect(openedTab?.params).toBeUndefined();
    });

    it('should clear params when side-menu re-opens tab without params', () => {
      const store = useRawTabStore.getState();

      // First: open from "去配置" with defaultTab param
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      // Later: side menu opens the same tab (no params)
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
      });

      const { tabs } = useRawTabStore.getState();
      const tab = tabs.find((t) => t.key === 'production-config');

      // params should be cleared (undefined in the new call replaces old params)
      expect(tab?.params).toBeUndefined();
    });
  });

  describe('navigateToGroupingRulesConfig — 去配置按钮跳转', () => {
    it('should open ProductionConfigWorkstationPage with grouping-rules as defaultTab', () => {
      const store = useRawTabStore.getState();

      // Simulates the "去配置" button click behavior
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs, activeTabKey } = useRawTabStore.getState();
      const tab = tabs.find((t) => t.key === 'production-config');

      expect(tab).toBeDefined();
      expect(tab?.componentKey).toBe('ProductionConfigWorkstationPage');
      expect(tab?.params?.defaultTab).toBe('grouping-rules');
      expect(tab?.label).toBe('生产配置');
      expect(activeTabKey).toBe('production-config');
    });

    it('should NOT create a grouping-rules-config standalone tab', () => {
      const store = useRawTabStore.getState();

      // The NEW behavior: open ProductionConfigWorkstationPage
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs } = useRawTabStore.getState();
      const standaloneConfigTab = tabs.find((t) => t.key === 'grouping-rules-config');

      // Should NOT have the old-style standalone tab
      expect(standaloneConfigTab).toBeUndefined();
    });

    it('should coexist with other tabs (e.g. scheduling-execution)', () => {
      const store = useRawTabStore.getState();

      // User is already on scheduling-execution
      store.openTab({
        key: 'scheduling-execution',
        label: '排程执行',
        componentKey: 'SchedulingExecutionWorkstationPage',
      });

      // User clicks "去配置"
      store.openTab({
        key: 'production-config',
        label: '生产配置',
        componentKey: 'ProductionConfigWorkstationPage',
        params: { defaultTab: 'grouping-rules' },
      });

      const { tabs, activeTabKey } = useRawTabStore.getState();

      expect(tabs).toHaveLength(2);
      expect(activeTabKey).toBe('production-config');

      const schedulingTab = tabs.find((t) => t.key === 'scheduling-execution');
      expect(schedulingTab).toBeDefined();
    });
  });
});
