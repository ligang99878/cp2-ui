import { SiteProvider, Spin, type SiteConfig, useAuthStore } from '@pane/web-core';
import type { PageRouteInfo } from '@pane/web-core';
import React, { lazy, Suspense } from 'react';
import { allPages } from './shell-pages';
import { mdmMeta } from './site-meta';

// ── Tab Registry ──
function lazyFromLoad(
  load: () => Promise<{ default: unknown }>,
): React.LazyExoticComponent<React.ComponentType<Record<string, unknown>>> {
  function isComp(value: unknown): value is React.ComponentType<Record<string, unknown>> {
    return typeof value === 'function';
  }
  const wrappedLoad = async (): Promise<{ default: React.ComponentType<Record<string, unknown>> }> => {
    const mod = await load();
    if (isComp(mod.default)) return { default: mod.default };
    throw new Error('lazyFromLoad: not a valid React component');
  };
  return lazy(wrappedLoad);
}

function buildLazyTabEntries(
  pagesMap: Record<string, PageRouteInfo>,
): Record<string, React.FC<Record<string, unknown>>> {
  const registry: Record<string, React.FC<Record<string, unknown>>> = {};
  for (const [key, desc] of Object.entries(pagesMap)) {
    if (!desc.load) continue;
    const LazyComp = lazyFromLoad(desc.load);
    if (desc.hasIdParam) {
      const W: React.FC<{ id?: string }> = ({ id }) => (
        <Suspense fallback={<Spin />}><LazyComp id={id} /></Suspense>
      );
      W.displayName = `Lazy(${key})`;
      registry[key] = W;
    } else {
      const W: React.FC<Record<string, unknown>> = (props) => (
        <Suspense fallback={<Spin />}><LazyComp {...props} /></Suspense>
      );
      W.displayName = `Lazy(${key})`;
      registry[key] = W;
    }
  }
  return registry;
}

const tabRegistry = buildLazyTabEntries(allPages);

const fullbleedKeys: ReadonlySet<string> = new Set(
  Object.entries(allPages)
    .filter(([, d]) => 'fullbleed' in d && d.fullbleed)
    .map(([k]) => k),
);

// ── Dev Auth（自动跳过登录） ──
const SKIP_AUTH = import.meta.env.VITE_SKIP_AUTH === 'true';
const DEV_TOKEN = import.meta.env.VITE_DEV_TOKEN || 'dev-token';

if (SKIP_AUTH) {
  const fullGrant = { ops: ['create', 'read', 'update', 'delete'], df: [], cols: '*' };
  const devMenuPerms: Record<string, typeof fullGrant> = {};
  const menuCodes = [
    'iam:users','iam:roles','iam:operation-logs',
    'mdm:items','mdm:process-mgmt','mdm:units-of-measure','mdm:boms',
    'pane-order:sales-orders','pane-order:ai-recognize','pane-order:samples','pane-order:partner-ledgers',
    'prod:production-orders','prod:optimization','prod:outsource-orders','prod:production-records',
    'prod:order-progress','prod:production-settings','prod:label-templates','prod:optimize-params','prod:project-progress',
  ];
  for (const code of menuCodes) devMenuPerms[code] = fullGrant;

  useAuthStore.setState({
    accessToken: DEV_TOKEN,
    user: {
      id: 'dev-user',
      username: 'admin',
      realName: '开发管理员',
      roles: [{ id: 'r1', code: 'platform_admin', scope: 'platform', name: '平台管理员' }],
      menuPerms: devMenuPerms,
    },
  });
}

// ── Site Config ──
const siteConfig: SiteConfig = {
  apiClient: null as any,  // 纯前端不需要 API client
  authApiClient: null as any,
  loginPath: '/login',
  siteName: 'CP2.0',
  logoSrc: '/images/logo.svg',
  logoFullSrc: '/images/logo_full.svg',
  systemCode: mdmMeta.systemCode,
  menuGroups: mdmMeta.menuGroups,
  tabRegistry,
  pathToTab: mdmMeta.pathToTab,
  tabToPath: mdmMeta.tabToPath,
  singlePageMode: false,
  fullbleedKeys,
};

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return <SiteProvider config={siteConfig}>{children}</SiteProvider>;
}
