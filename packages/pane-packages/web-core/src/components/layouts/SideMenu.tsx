import { useEffect, useMemo, useCallback } from 'react';
import { useRouter } from '@/lib/next-compat';
import { Layout, Menu, ConfigProvider, App } from 'antd';
import type { ThemeConfig } from 'antd';
import { useTabStore } from '../../stores/tab.store';
import { useUIStore } from '../../stores/ui.store';
import { useSiteConfig } from '../../context/SiteConfigContext';
import type { MenuGroup, MenuItem, MenuEntry } from '../../context/SiteConfigContext';
import { usePermission } from '../../hooks/usePermission';
import { useDomainStore } from '../../stores/domain.store';
import { useUserScope } from '../../hooks/useUserScope';
import { useAuthStore } from '../../stores/auth.store';
import { useSideMenuItems } from './useSideMenuItems';
import SideMenuOpenTabs from './SideMenuOpenTabs';
import SideMenuToggle from './SideMenuToggle';

import { designTokens as dt } from '../../styles/design-tokens';

const isMenuItem = (entry: MenuEntry): entry is MenuItem => !('type' in entry);

// 局部主题（local theme，仅作用于侧边栏）：深蓝渐变背景 + 白色文字方案
// ⚙️ siderBg 从 design-tokens.ts 读取，禁止硬编码
const siderTheme: ThemeConfig = {
  components: {
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      popupBg: dt.siderSubMenuBg,
      itemColor: dt.siderText,
      itemHoverColor: 'rgba(255, 255, 255, 0.9)',
      itemHoverBg: dt.siderItemHoverBg,
      itemSelectedBg: dt.siderItemSelectedBg,
      itemSelectedColor: dt.siderItemSelectedText,
      groupTitleColor: 'rgba(255, 255, 255, 0.5)',
      itemHeight: 40,
      itemMarginInline: 0,
      itemMarginBlock: 4,
      itemBorderRadius: 0,
      fontSize: 13,
      iconSize: 16,
      collapsedIconSize: 16,
      darkItemBg: 'transparent',
      darkSubMenuItemBg: 'transparent',
      darkItemColor: dt.siderText,
      darkItemHoverColor: 'rgba(255, 255, 255, 0.9)',
      darkItemHoverBg: dt.siderItemHoverBg,
      darkItemSelectedBg: dt.siderItemSelectedBg,
      darkItemSelectedColor: dt.siderItemSelectedText,
      darkGroupTitleColor: 'rgba(255, 255, 255, 0.5)',
    },
    Layout: {
      siderBg: '#0b1b4e',
    },
  },
};

export default function SideMenu() {
  const router = useRouter();
  const openTab = useTabStore((s) => s.openTab);
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const tabs = useTabStore((s) => s.tabs);
  const setActiveTab = useTabStore((s) => s.setActiveTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const closeAllTabs = useTabStore((s) => s.closeAllTabs);
  const dirtyTabKeys = useTabStore((s) => s.dirtyTabKeys);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const expandedGroups = useUIStore((s) => s.expandedGroups);
  const toggleGroup = useUIStore((s) => s.toggleGroup);
  const { menuGroups, systemCode, domainMode } = useSiteConfig();
  const { hasMenu } = usePermission();
  const activeDomain = useDomainStore((s) => s.activeDomain);
  const userScope = useUserScope();
  const activeTenantId = useAuthStore((s) => s.activeTenantId);

  const visibleMenuGroups: MenuGroup[] = useMemo(() => {
    const filtered =
      systemCode
        ? menuGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) => {
                if ('type' in item && item.type === 'group') return true;
                const mi = item as MenuItem;
                if (!mi.menuCode) return true;
                if (mi.menuCode.includes(':')) {
                  const colonIdx = mi.menuCode.indexOf(':');
                  return hasMenu(mi.menuCode.slice(0, colonIdx), mi.menuCode.slice(colonIdx + 1));
                }
                return hasMenu(systemCode, mi.menuCode);
              }),
            }))
            .filter((group) => group.items.some((i) => isMenuItem(i)) || !!group.tab || !!group.navigateTo)
        : menuGroups;

    const isPlatformWithoutTenant = userScope === 'platform' && !activeTenantId;

    if (domainMode && activeDomain) {
      return filtered.filter((g) => {
        if (g.scope && g.scope !== activeDomain) return false;
        if (isPlatformWithoutTenant && g.scope === 'tenant') return false;
        return true;
      });
    }

    if (userScope === 'platform') {
      return filtered.filter((g) => !g.scope || g.scope === 'platform');
    }

    return filtered.filter((g) => !g.scope || g.scope === userScope);
  }, [menuGroups, systemCode, hasMenu, domainMode, activeDomain, userScope, activeTenantId]);

  const { modal } = App.useApp();

  const handleCloseAllTabs = useCallback(() => {
    const dirtyTabs = tabs.filter((t) => dirtyTabKeys.includes(t.key));
    if (dirtyTabs.length > 0) {
      modal.confirm({
        title: '关闭所有页面？',
        content: (
          <div>
            <p>以下页面有未保存的更改，关闭后将丢失：</p>
            <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
              {dirtyTabs.map((tab) => (
                <li key={tab.key}>{tab.label}</li>
              ))}
            </ul>
          </div>
        ),
        okText: '仍要关闭',
        okButtonProps: { danger: true },
        cancelText: '取消',
        onOk: () => closeAllTabs(),
      });
    } else {
      modal.confirm({
        title: '关闭所有页面？',
        content: '确定关闭所有已打开页面？',
        okText: '关闭',
        cancelText: '取消',
        onOk: () => closeAllTabs(),
      });
    }
  }, [tabs, dirtyTabKeys, modal, closeAllTabs]);

  // 挂载时自动展开第一个可见菜单组（auto-expand first visible group on mount）
  useEffect(() => {
    if (visibleMenuGroups.length > 0 && !expandedGroups[visibleMenuGroups[0]!.key]) {
      toggleGroup(visibleMenuGroups[0]!.key);
    }
  }, []); // intentional: run only on mount

  // 由 activeTabKey 推导当前激活的菜单 key（active menu key）
  const activeMenuKey = activeTabKey?.split(':')[0] || '';

  const navigate = useCallback((path: string) => router.push(path), [router]);
  const antMenuItems = useSideMenuItems(visibleMenuGroups, collapsed, openTab, navigate);

  // openKeys 与 expandedGroups 双向同步
  const openKeys = useMemo(
    () => visibleMenuGroups.filter((g) => expandedGroups[g.key]).map((g) => g.key),
    [visibleMenuGroups, expandedGroups],
  );

  // ── 全局键盘快捷键：Ctrl+\ 切换侧边栏 ──
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  const handleOpenChange = useCallback(
    (newOpenKeys: string[]) => {
      const current = new Set(openKeys);
      const next = new Set(newOpenKeys);
      const all = new Set<string>([...Array.from(current), ...Array.from(next)]);
      for (const k of all) {
        if (current.has(k) !== next.has(k)) {
          toggleGroup(k);
        }
      }
    },
    [openKeys, toggleGroup],
  );

  return (
    <ConfigProvider theme={siderTheme}>
      <Layout.Sider
        className="side-menu-sider"
        collapsed={collapsed}
        collapsedWidth={52}
        width={200}
        trigger={null}
      >
        {/* 主菜单（antd Menu，inline 模式） */}
        <Menu
          className="side-menu__menu"
          mode="inline"
          theme="dark"
          inlineCollapsed={collapsed}
          items={antMenuItems}
          openKeys={openKeys}
          onOpenChange={handleOpenChange}
          selectedKeys={activeMenuKey ? [activeMenuKey] : []}
          inlineIndent={16}
        />

        {/*
          「已打开」列表已从侧边栏迁移至顶部 PageTabs（antd v6 原生 Tabs editable-card，
          浏览器风格）。详见 apps/admin/src/components/layout/PageTabs.tsx。
          底层 useTabStore 状态未变，PageTabs 与侧边栏菜单实时同步。
        */}

        <SideMenuOpenTabs
          tabs={tabs}
          activeTabKey={activeTabKey}
          collapsed={collapsed}
          onSetActiveTab={setActiveTab}
          onCloseTab={closeTab}
          onCloseAllTabs={handleCloseAllTabs}
        />

        {/* 用户区已移至 DashboardHeader 顶栏 */}
        {/* <SideMenuUserSection collapsed={collapsed} /> */}

        <SideMenuToggle collapsed={collapsed} onToggle={toggleSidebar} />
      </Layout.Sider>
    </ConfigProvider>
  );
}
