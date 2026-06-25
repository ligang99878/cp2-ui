import { useEffect, useMemo, useState, useRef } from 'react';
import { usePathname, useRouter } from '@/lib/next-compat';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useTabStore } from '../../stores/tab.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUIStore } from '../../stores/ui.store';
import { useDomainStore } from '../../stores/domain.store';
import { useIsPlatformUser } from '../../hooks/useIsPlatformUser';
import { PaneCard } from '../common/PaneCard';
import { SubAppErrorBoundary } from '../common/SubAppErrorBoundary';
import { ShellTopTabs } from './ShellTopTabs';
import { extractTenantCode } from '../../providers/TenantGuard';
import DashboardHeader from './DashboardHeader';
import SideMenu from './SideMenu';
import '../../styles/dashboard.css';

/**
 * Module-level WelcomePage fallback — reads WelcomePage from tabRegistry.
 * Defined OUTSIDE DashboardLayout to avoid re-creating on every render.
 */
function WelcomePageFallback() {
  const { tabRegistry } = useSiteConfig();
  const WelcomeComponent = tabRegistry?.WelcomePage;
  return WelcomeComponent ? <WelcomeComponent /> : null;
}

export default function DashboardLayout({ children }: { children?: React.ReactNode }) {
  const { tabRegistry, pathToTab, tabToPath, apiClient, fullbleedKeys } = useSiteConfig();
  const tabs = useTabStore((s) => s.tabs);
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const openTab = useTabStore((s) => s.openTab);
  const closeAllTabs = useTabStore((s) => s.closeAllTabs);
  const pathname = usePathname();
  const router = useRouter();
  const lastProcessedPathnameRef = useRef<string | null>(null);
  const user = useAuthStore((s) => s.user);
  const activeTenantId = useAuthStore((s) => s.activeTenantId);
  const isPlatformUser = useIsPlatformUser();
  const [domainReady, setDomainReady] = useState(false);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const activeDomain = useDomainStore((s) => s.activeDomain);
  const prevDomainRef = useRef(activeDomain);

  // Domain switch → clear all tabs（域切换时清空已打开页面）
  // 行为对齐 switchIdentity（L73 in DashboardHeader.tsx）：上下文变化 = 状态清零，
  // 消除平台页面残留在租户视图中的 UI 漏洞。
  useEffect(() => {
    const prev = prevDomainRef.current;
    prevDomainRef.current = activeDomain;
    // 仅在从一个有效域切换到另一个有效域时清空（首次加载 null→X 不触发）
    if (prev && activeDomain && prev !== activeDomain) {
      closeAllTabs();
    }
  }, [activeDomain, closeAllTabs]);

  // Route guard: platform users without an active tenant context cannot access tenant-prefixed routes.
  // 路由级防护：平台超管未切换租户上下文时禁止直接访问 /tenant-mdm/*，避免请求缺失 X-Tenant-Id
  // 同时作为渲染闸门，在 redirect 完成前不渲染 children，避免 BomManagementPage 等子组件提前发起 API 请求。
  const shouldBlockTenantPath = Boolean(
    isPlatformUser && !activeTenantId && pathname && pathname.startsWith('/tenant-mdm/'),
  );
  useEffect(() => {
    if (shouldBlockTenantPath) {
      router.replace('/dashboard');
    }
  }, [shouldBlockTenantPath, router]);

  // Auto-detect domain + resolve activeTenantId.
  // 历史背景：原 TenantGuard 负责调用 /tenants/by-code/:code 解析租户并写入
  // useAuthStore.activeTenantId（API Client 据此注入 X-Tenant-Id header）。
  // TenantGuard 移除后，租户上下文需在 DashboardLayout 内重建，否则租户域请求
  // 缺少 X-Tenant-Id 将无法返回数据。
  // NOTE: Read activeDomain via getState() to avoid feedback loop (effect sets domain → triggers itself)
  useEffect(() => {
    if (!user) return;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    const tenantCode = extractTenantCode(hostname);
    const { activeDomain, setDomain } = useDomainStore.getState();
    const { activeTenantId, setActiveTenantId } = useAuthStore.getState();

    if (tenantCode) {
      // 子域名模式：当前域固定为 tenant
      if (activeDomain !== 'tenant') setDomain('tenant');

      // 已有 activeTenantId → 跳过解析，避免重复 API 调用
      if (activeTenantId) {
        setDomainReady(true);
        return;
      }

      // 通过 /tenants/by-code/:code 解析租户 ID（@Public 端点，无需鉴权）
      let cancelled = false;
      apiClient
        .get<{ id?: string }>(`/tenants/by-code/${tenantCode}`)
        .then((res) => {
          if (cancelled) return;
          const id = res.data?.id;
          if (id) useAuthStore.getState().setActiveTenantId(id);
        })
        .catch(() => {
          // 解析失败不阻塞渲染；后续 API 请求会因缺少 X-Tenant-Id 而失败，
          // 由各业务页面自行处理 401/403。
        })
        .finally(() => {
          if (!cancelled) setDomainReady(true);
        });
      return () => {
        cancelled = true;
      };
    }

    if (!isPlatformUser) {
      // 租户用户访问无子域名场景：用 JWT 中的 user.tenantId 兜底
      if (activeDomain !== 'tenant') setDomain('tenant');
      if (!activeTenantId && user.tenantId) {
        setActiveTenantId(user.tenantId as string);
      }
    } else {
      // 平台用户无子域名 → platform 域
      if (activeDomain !== 'platform') setDomain('platform');
    }
    setDomainReady(true);
    return undefined;
  }, [user, isPlatformUser, apiClient]);

  // On mount and when pathname changes: open tab based on URL
  // This ensures the URL-based tab takes priority over persisted tabs,
  // fixing the issue where old tabs from sessionStorage would prevent dashboard from loading.
  // NOTE: Fires on every pathname change to support bookmarks and direct URL access.
  useEffect(() => {
    // Only process if pathname has actually changed (to avoid unnecessary work)
    if (lastProcessedPathnameRef.current === pathname) {
      return;
    }
    // Block tab open when this path is being redirected away — prevents the
    // forbidden tenant page from briefly mounting and firing API calls.
    if (shouldBlockTenantPath) {
      return;
    }
    lastProcessedPathnameRef.current = pathname;

    const tabDef = pathToTab(pathname);
    if (tabDef) {
      // Check if this tab is already open to avoid re-opening
      const tabExists = tabs.some((t) => t.key === tabDef.key);
      if (!tabExists) {
        // Open the tab corresponding to the current URL when it doesn't exist
        openTab(tabDef);
      }
    }
  }, [pathname, pathToTab, openTab, tabs, shouldBlockTenantPath]);

  // Clean up invalid tabs from sessionStorage (whose components no longer exist in tabRegistry)
  // This prevents old tabs from blocking the dashboard from loading
  useEffect(() => {
    // Find tabs with missing components
    const invalidTabs = tabs.filter((tab) => !tabRegistry[tab.componentKey]);
    if (invalidTabs.length > 0) {
      // If all tabs are invalid, clear them all to show welcome page
      if (invalidTabs.length === tabs.length) {
        // Clear all tabs (will trigger dashboard opening logic above)
        closeAllTabs();
      }
    }
  }, [tabs, tabRegistry, closeAllTabs]);

  // Sync URL when active tab changes
  useEffect(() => {
    if (activeTabKey) {
      const targetPath = tabToPath(activeTabKey);
      if (window.location.pathname !== targetPath) {
        window.history.replaceState(null, '', targetPath);
      }
    }
  }, [activeTabKey, tabToPath]);

  // Suppress the Next.js children rendering (route stubs render null)
  void children;

  // Deduplicate tabs by key — safety net for edge cases (HMR, stale sessionStorage)
  const uniqueTabs = useMemo(() => {
    const seen = new Set<string>();
    return tabs.filter((tab) => {
      if (seen.has(tab.key)) return false;
      seen.add(tab.key);
      return true;
    });
  }, [tabs]);

  // Loading gate: don't render until domain detection completes (prevents stale tenant menu flash)
  if (!domainReady) {
    return null;
  }

  // Render-time guard: while a forbidden tenant path is being redirected away,
  // suppress children rendering so child pages don't fire API requests that
  // would fail with "Platform user must specify X-Tenant-Id header".
  if (shouldBlockTenantPath) {
    return null;
  }

  // Determine if the active tab is a fullbleed page (no padding, no breadcrumb)
  const activeTab = uniqueTabs.find((t) => t.key === activeTabKey);
  const isFullbleed = Boolean(activeTab && fullbleedKeys?.has(activeTab.componentKey));

  return (
    <div className="dashboard-layout">
      <DashboardHeader collapsed={collapsed} />
      <div className="dashboard-body">
        <SideMenu />
        <div className="dashboard-content">
          <ShellTopTabs />
          <div className={`dashboard-content__inner${isFullbleed ? ' dashboard-content__inner--fullbleed' : ''}`}>
            <PaneCard preset="FLUSH" className="shell-content-frame">
              {uniqueTabs.length === 0 ? (
                <WelcomePageFallback />
              ) : (
                uniqueTabs.map((tab) => {
                  const Component = tabRegistry[tab.componentKey];
                  if (!Component) return null;
                  const isActive = tab.key === activeTabKey;

                  // 只挂载活跃的 tab，避免并发初始化多个 AG Grid
                  if (!isActive) {
                    return <div key={tab.key} style={{ display: 'none' }} />;
                  }

                  const subAppName = tab.componentKey.includes('/') ? tab.componentKey.split('/')[0] : undefined;
                  return (
                    <div
                      key={tab.key}
                      className="dashboard-tab-pane"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 1,
                        minHeight: 0,
                        overflowY: 'auto',
                      }}
                    >
                      <SubAppErrorBoundary
                        subAppName={subAppName}
                        componentKey={tab.componentKey}
                      >
                        <Component id={tab.params?.id} {...tab.params} />
                      </SubAppErrorBoundary>
                    </div>
                  );
                })
              )}
            </PaneCard>
          </div>
        </div>
      </div>
    </div>
  );
}
