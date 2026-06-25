'use client';

import { useShellTopTabsStore } from '../../stores/shell-top-tabs.store';

export function ShellTopTabs() {
  const items = useShellTopTabsStore((state) => state.items);
  const activeKey = useShellTopTabsStore((state) => state.activeKey);
  const activateTab = useShellTopTabsStore((state) => state.activateTab);
  const isEmpty = items.length === 0;

  return (
    <div className="shell-top-tabs">
      <div
        className={`shell-top-tabs__nav${isEmpty ? ' shell-top-tabs__nav--empty' : ''}`}
        role="tablist"
        aria-label="页面顶部导航"
        aria-hidden={isEmpty || undefined}
      >
        {items.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              className={`shell-top-tabs__item${isActive ? ' shell-top-tabs__item--active' : ''}`}
              role="tab"
              aria-selected={isActive}
              disabled={item.disabled}
              onClick={() => activateTab(item.key)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
