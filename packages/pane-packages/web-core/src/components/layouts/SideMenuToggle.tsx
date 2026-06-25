'use client';

import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';

interface SideMenuToggleProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function SideMenuToggle({ collapsed, onToggle }: SideMenuToggleProps) {
  return (
    <div
      className="side-menu__toggle"
      role="button"
      tabIndex={0}
      aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
    </div>
  );
}
