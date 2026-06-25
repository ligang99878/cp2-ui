/**
 * useRawTabStore 单元测试
 *
 * 验证标签页状态管理的核心行为：
 * - openTab：打开/复用标签页，保留 params，激活新标签
 * - closeTab：关闭标签并自动切换激活标签
 * - closeAllTabs：关闭所有可关闭标签
 * - closeOtherTabs / closeLeftTabs / closeRightTabs：批量关闭并同步 dirty 状态
 * - markTabDirty / dirtyTabKeys：追踪未保存更改
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useRawTabStore } from '../../src/stores/tab.store';

beforeEach(() => {
  useRawTabStore.setState({ tabs: [], activeTabKey: '', dirtyTabKeys: [] });
});

describe('useRawTabStore — openTab', () => {
  it('应打开新标签并激活', () => {
    useRawTabStore.getState().openTab({
      key: 'production-config',
      label: '生产配置',
      componentKey: 'ProductionConfigWorkstationPage',
    });

    const { tabs, activeTabKey } = useRawTabStore.getState();
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toMatchObject({
      key: 'production-config',
      label: '生产配置',
      componentKey: 'ProductionConfigWorkstationPage',
    });
    expect(activeTabKey).toBe('production-config');
  });

  it('相同 key 重新打开时不应重复，且更新字段', () => {
    const store = useRawTabStore.getState();
    store.openTab({
      key: 'production-config',
      label: '生产配置',
      componentKey: 'ProductionConfigWorkstationPage',
    });
    store.openTab({
      key: 'production-config',
      label: '生产配置-新',
      componentKey: 'ProductionConfigWorkstationPageV2',
      params: { defaultTab: 'grouping-rules' },
    });

    const { tabs } = useRawTabStore.getState();
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toMatchObject({
      label: '生产配置-新',
      componentKey: 'ProductionConfigWorkstationPageV2',
      params: { defaultTab: 'grouping-rules' },
    });
  });

  it('应保留 params（去配置跳转验证）', () => {
    useRawTabStore.getState().openTab({
      key: 'production-config',
      label: '生产配置',
      componentKey: 'ProductionConfigWorkstationPage',
      params: { defaultTab: 'grouping-rules' },
    });

    const { tabs } = useRawTabStore.getState();
    const tab = tabs.find((t) => t.key === 'production-config');
    expect(tab).toBeDefined();
    expect(tab?.params).toEqual({ defaultTab: 'grouping-rules' });
  });

  it('侧边菜单重新打开同一标签时应清除 params', () => {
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
    });

    const { tabs } = useRawTabStore.getState();
    const tab = tabs.find((t) => t.key === 'production-config');
    expect(tab?.params).toBeUndefined();
  });
});

describe('useRawTabStore — closeTab', () => {
  it('关闭非激活标签时不应切换激活标签', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'a', label: 'A', componentKey: 'A' });
    store.openTab({ key: 'b', label: 'B', componentKey: 'B' });
    store.closeTab('a');

    const { tabs, activeTabKey } = useRawTabStore.getState();
    expect(tabs).toHaveLength(1);
    expect(activeTabKey).toBe('b');
  });

  it('关闭激活标签时应激活相邻标签', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'a', label: 'A', componentKey: 'A' });
    store.openTab({ key: 'b', label: 'B', componentKey: 'B' });
    store.openTab({ key: 'c', label: 'C', componentKey: 'C' });
    store.closeTab('b');

    expect(useRawTabStore.getState().activeTabKey).toBe('c');
  });
});

describe('useRawTabStore — dirty tab tracking', () => {
  it('标记标签为 dirty', () => {
    useRawTabStore.getState().markTabDirty('production-config', true);
    expect(useRawTabStore.getState().dirtyTabKeys).toContain('production-config');
  });

  it('取消 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.markTabDirty('production-config', true);
    store.markTabDirty('production-config', false);
    expect(useRawTabStore.getState().dirtyTabKeys).not.toContain('production-config');
  });

  it('重复标记同一标签不应重复 key', () => {
    const store = useRawTabStore.getState();
    store.markTabDirty('production-config', true);
    store.markTabDirty('production-config', true);
    expect(useRawTabStore.getState().dirtyTabKeys).toEqual(['production-config']);
  });

  it('关闭标签时应同步移除 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'a', label: 'A', componentKey: 'A' });
    store.openTab({ key: 'b', label: 'B', componentKey: 'B' });
    store.markTabDirty('a', true);
    store.markTabDirty('b', true);
    store.closeTab('a');

    expect(useRawTabStore.getState().dirtyTabKeys).toEqual(['b']);
  });

  it('closeAllTabs 应清空所有 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'a', label: 'A', componentKey: 'A' });
    store.openTab({ key: 'b', label: 'B', componentKey: 'B' });
    store.markTabDirty('a', true);
    store.markTabDirty('b', true);
    store.closeAllTabs();

    expect(useRawTabStore.getState().dirtyTabKeys).toEqual([]);
  });

  it('closeOtherTabs 应只保留当前标签的 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'keep', label: 'Keep', componentKey: 'Keep' });
    store.openTab({ key: 'drop', label: 'Drop', componentKey: 'Drop' });
    store.markTabDirty('keep', true);
    store.markTabDirty('drop', true);
    store.closeOtherTabs('keep');

    expect(useRawTabStore.getState().dirtyTabKeys).toEqual(['keep']);
  });

  it('closeLeftTabs 应移除左侧标签的 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'left', label: 'Left', componentKey: 'Left' });
    store.openTab({ key: 'right', label: 'Right', componentKey: 'Right' });
    store.markTabDirty('left', true);
    store.markTabDirty('right', true);
    store.closeLeftTabs('right');

    expect(useRawTabStore.getState().dirtyTabKeys).toEqual(['right']);
  });

  it('closeRightTabs 应移除右侧标签的 dirty 标记', () => {
    const store = useRawTabStore.getState();
    store.openTab({ key: 'left', label: 'Left', componentKey: 'Left' });
    store.openTab({ key: 'right', label: 'Right', componentKey: 'Right' });
    store.markTabDirty('left', true);
    store.markTabDirty('right', true);
    store.closeRightTabs('left');

    expect(useRawTabStore.getState().dirtyTabKeys).toEqual(['left']);
  });
});
