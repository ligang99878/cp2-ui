'use client';

import { CloseOutlined, CloseCircleOutlined } from '@ant-design/icons';
import type { TabItem } from '../../stores/tab.store';

interface SideMenuOpenTabsProps {
  tabs: TabItem[];
  activeTabKey: string | null;
  collapsed: boolean;
  onSetActiveTab: (key: string) => void;
  onCloseTab: (key: string) => void;
  onCloseAllTabs: () => void;
}

export default function SideMenuOpenTabs({
  tabs,
  activeTabKey,
  collapsed,
  onSetActiveTab,
  onCloseTab,
  onCloseAllTabs,
}: SideMenuOpenTabsProps) {
  if (collapsed || tabs.length === 0) return null;

  return (
    <div className="side-menu__tabs">
      <div className="side-menu__tabs-header">
        <span>已打开页面</span>
        <span
          className="side-menu__tabs-close-all"
          onClick={onCloseAllTabs}
          role="button"
          aria-label="关闭所有已打开页面"
          title="关闭所有已打开页面"
        >
          <CloseCircleOutlined style={{ fontSize: 12 }} />
        </span>
      </div>
      <div className="side-menu__tab-list">
        {tabs.map((tab) => {
          const isActive = tab.key === activeTabKey;
          return (
            <div
              key={tab.key}
              className={`side-menu__tab-item ${isActive ? 'side-menu__tab-item--active' : ''}`}
              onClick={() => onSetActiveTab(tab.key)}
              title={tab.label}
            >
              <span className="side-menu__tab-label">{tab.label}</span>
              {tab.closable !== false && (
                <span
                  className="side-menu__tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.key);
                  }}
                  role="button"
                  aria-label={`关闭${tab.label}`}
                >
                  <CloseOutlined style={{ fontSize: 10 }} />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
