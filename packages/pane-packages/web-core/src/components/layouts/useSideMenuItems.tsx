'use client';

import { useMemo } from 'react';
import { Popover } from 'antd';
import type { MenuProps } from 'antd';
import type { MenuGroup, MenuItem } from '../../context/SiteConfigContext';
import type { TabItem } from '../../stores/tab.store';

type AntMenuItem = NonNullable<MenuProps['items']>[number];

export function useSideMenuItems(
  visibleMenuGroups: MenuGroup[],
  collapsed: boolean,
  openTab: (tab: TabItem) => void,
  onNavigate?: (path: string) => void,
): AntMenuItem[] {
  return useMemo(() => {
    // collapsed 时：所有菜单项统一渲染为不带 children 的 MenuItem
    // 有子菜单的组：tooltip 内容为可点击的子项列表
    // 无子菜单的组（直达项）：tooltip 内容为标签名（与 antd 默认行为一致）
    if (collapsed) {
      return visibleMenuGroups.map((group): AntMenuItem => {
        const isFlat = group.items.length === 0 && (!!group.tab || !!group.navigateTo);

        // navigateTo 直达项：使用 router 导航而非打开 tab
        if (isFlat && group.navigateTo && onNavigate) {
          return {
            key: group.key,
            icon: group.icon,
            label: group.label,
            onClick: () => onNavigate(group.navigateTo!),
          };
        }

        // 无子菜单的直达项：label 就是标签名（antd 在 inlineCollapsed 时自动用 label 作 Tooltip 内容）
        if (isFlat) {
          return {
            key: group.key,
            icon: group.icon,
            label: group.label,
            onClick: () => openTab(group.tab!),
          };
        }

        // 有子菜单的组：提取可点击的 MenuItem（过滤掉分组头）
        const menuItems = group.items.filter(
          (entry): entry is MenuItem => !('type' in entry),
        );

        if (menuItems.length === 0) {
          // 仅含分组头、无可点击项 → 退化为直达项
          return {
            key: group.key,
            icon: group.icon,
            label: group.label,
            onClick: () => {
              if (group.tab) openTab(group.tab);
            },
          };
        }

        // 有子菜单的 collapsed 项：
        // 用 antd Popover 手动包裹 icon，内容区展示可点击的子项列表；
        // 同时禁用 antd Menu 内置 tooltip，避免两者样式/交互冲突。
        const submenuContent = (
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 120 }}>
            {menuItems.map((item) => (
              <div
                key={item.key}
                style={{
                  padding: '5px 12px',
                  cursor: 'pointer',
                  color: 'rgba(255,255,255,0.85)',
                  whiteSpace: 'nowrap',
                }}
                onClick={() => openTab(item.tab)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#fff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'rgba(255,255,255,0.85)';
                }}
              >
                {item.label}
              </div>
            ))}
          </div>
        );

        return {
          key: group.key,
          icon: (
            <Popover
              content={submenuContent}
              placement="right"
              trigger="hover"
              arrow
              color="rgba(0, 0, 0, 0.85)"
              styles={{ container: { padding: '4px 0' } }}
              mouseEnterDelay={0}
              mouseLeaveDelay={0.1}
              getPopupContainer={() => document.body}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center' }}>{group.icon}</span>
            </Popover>
          ),
          label: group.label,
          title: '',
          onClick: () => {
            if (group.tab) openTab(group.tab);
          },
        };
      });
    }

    // 展开（非 collapsed）时的原有逻辑
    return visibleMenuGroups.map((group): AntMenuItem => {
      const isFlat = group.items.length === 0 && (!!group.tab || !!group.navigateTo);

      // navigateTo 直达项：使用 router 导航而非打开 tab
      if (isFlat && group.navigateTo && onNavigate) {
        return {
          key: group.key,
          icon: group.icon,
          label: group.label,
          onClick: () => onNavigate(group.navigateTo!),
        };
      }

      // 直达菜单项：group 没有子项，但带 tab → 渲染为单个菜单项
      if (isFlat) {
        return {
          key: group.key,
          icon: group.icon,
          label: group.label,
          onClick: () => openTab(group.tab!),
        };
      }
      // 普通分组：把 items 映射为 children，遇到 MenuItemGroup 创建 antd 'group' 项
      const children: AntMenuItem[] = [];
      let currentGroupChildren: AntMenuItem[] | null = null;
      group.items.forEach((entry, idx) => {
        if ('type' in entry && entry.type === 'group') {
          // 子分组头（sub-group header）：用 antd 的 type: 'group'
          const newGroup: AntMenuItem = {
            type: 'group',
            key: `${group.key}__sub__${idx}`,
            label: entry.label,
            children: [],
          };
          // 后续子项追加到这个 group 内
          children.push(newGroup);
          // antd 的 type:'group' 项需要 children 数组承接后续项
          currentGroupChildren = (newGroup as { children: AntMenuItem[] }).children;
        } else {
          const item = entry as MenuItem;
          const child: AntMenuItem = {
            key: item.key,
            icon: item.icon,
            label: item.label,
            onClick: () => openTab(item.tab),
          };
          if (currentGroupChildren) {
            currentGroupChildren.push(child);
          } else {
            children.push(child);
          }
        }
      });

      const submenu: AntMenuItem = {
        key: group.key,
        icon: group.icon,
        label: group.label,
        children,
        // 既有 tab 又有 items：点击 SubMenu 标题也打开对应 tab（onTitleClick）
        ...(group.tab
          ? {
              onTitleClick: () => {
                openTab(group.tab!);
              },
            }
          : {}),
      };
      return submenu;
    });
  }, [visibleMenuGroups, openTab, collapsed, onNavigate]);
}
