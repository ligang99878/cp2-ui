// hooks-exempt: infrastructure setup — apiClient passed to SiteProvider config, not used for data fetching

import { SiteProvider, Spin, type SiteConfig, useAuthStore } from '@pane/web-core';
import type { PageRouteInfo } from '@pane/web-core';
import React, { lazy, Suspense } from 'react';

import styles from './providers.module.css';

import { apiClient, authApiClient } from '@/lib/api-client-instances';
import { allPages } from '@/shell-pages';
import { mdmMeta } from '@/site-meta';
import WorkshopEntryButton from '@/components/layout/WorkshopEntryButton';

// OperationsPage 改为 lazy 加载：避免顶层 import 把大页面及表格实现拖入 root chunk，
// 否则未登录用户访问 /login 时也会下载整页代码。
const LazyOperationsPage = lazy(() => import('@/components/pages/OperationsPage'));

/**
 * 泛型辅助：消除 PageRouteInfo.load（返回 ComponentType<never>）与 React.lazy 的类型不兼容。
 * ComponentType<never> 在逆变位理论上兼容任何 props，但 React ComponentClass 的
 * getDerivedStateFromProps 参数逆变导致结构化类型不兼容。
 * 此函数通过 type predicate（类型谓词）在运行时检查后安全窄化类型。
 */
function lazyFromLoad(
  load: () => Promise<{ default: unknown }>,
): React.LazyExoticComponent<React.ComponentType<Record<string, unknown>>> {
  /** 类型谓词：运行时验证值是否为有效 React 组件 */
  function isComp(value: unknown): value is React.ComponentType<Record<string, unknown>> {
    return typeof value === 'function';
  }
  const wrappedLoad = async (): Promise<{ default: React.ComponentType<Record<string, unknown>> }> => {
    const mod = await load();
    if (isComp(mod.default)) {
      return { default: mod.default };
    }
    throw new Error('lazyFromLoad: loaded module default is not a valid React component');
  };
  return lazy(wrappedLoad);
}

// ── Tab Registry (unified lazy-loading) ──────────────────────────

/**
 * Build lazy wrappers for all pages in the registry.
 * Uses React.lazy for code-splitting — pages are loaded on first navigation.
 */
function buildLazyTabEntries(
  pagesMap: Record<string, PageRouteInfo>,
): Record<string, React.FC<Record<string, unknown>>> {
  const registry: Record<string, React.FC<Record<string, unknown>>> = {};
  for (const [key, desc] of Object.entries(pagesMap)) {
    if (!desc.load) continue;
    // PageRouteInfo.load 返回 ComponentType<never>（底类型），在函数参数逆变规则下
    // 任何具体 props 的组件都能赋给该位置。但 lazy() 的类型签名不完全兼容，
    // 需要通过泛型辅助函数包装以消除类型不兼容。
    const LazyComp = lazyFromLoad(desc.load);
    if (desc.hasIdParam) {
      const DetailWrapper: React.FC<{ id?: string }> = ({ id }) => (
        <Suspense fallback={<Spin className={styles.flexCenter} />}>
          <LazyComp id={id} />
        </Suspense>
      );
      DetailWrapper.displayName = `LazyDetail(${key})`;
      registry[key] = DetailWrapper;
    } else {
      const PageWrapper: React.FC<Record<string, unknown>> = (props) => (
        <Suspense fallback={<Spin className={styles.flexCenter} />}>
          <LazyComp {...props} />
        </Suspense>
      );
      PageWrapper.displayName = `LazyPage(${key})`;
      registry[key] = PageWrapper;
    }
  }
  return registry;
}

const lazyEntries = buildLazyTabEntries(allPages);

const tabRegistry: Record<string, React.FC<{ id?: string }>> = {
  ...lazyEntries,
  // Special override: OperationsPage receives initialCategoryId from tab id param
  OperationsPage: ({ id }) => (
    <Suspense fallback={<Spin className={styles.flexCenter} />}>
      <LazyOperationsPage initialCategoryId={id} />
    </Suspense>
  ),
};

// ── Fullbleed keys (pages that fill the entire content area without padding) ──
const fullbleedKeys: ReadonlySet<string> = new Set(
  Object.entries(allPages)
    .filter(([, desc]) => 'fullbleed' in desc && desc.fullbleed)
    .map(([key]) => key),
);

// ── Site Config ──────────────────────────────────────────────────
const adminSiteConfig: SiteConfig = {
  apiClient,
  authApiClient,
  loginPath: '/login',
  siteName: 'MDM',
  logoSrc: '/images/logo.svg',
  logoFullSrc: '/images/logo_full.svg',
  systemCode: mdmMeta.systemCode,
  menuGroups: mdmMeta.menuGroups,
  tabRegistry,
  pathToTab: mdmMeta.pathToTab,
  tabToPath: mdmMeta.tabToPath,
  singlePageMode: false,
  fullbleedKeys,
  headerExtra: <WorkshopEntryButton />,
  domainMode: {
    domains: [
      { scope: 'platform', label: '平台管理', description: 'IAM与平台主数据管理', icon: '🏢' },
      { scope: 'tenant', label: '租户配置', description: '租户级数据与业务配置', icon: '🏭' },
    ],
  },
};

// ── Dev Auth ─────────────────────────────────────────────────────
const SKIP_AUTH = import.meta.env.VITE_SKIP_AUTH === 'true';

const DEV_TOKEN = import.meta.env.VITE_DEV_TOKEN || '';

function ensureDevToken() {
  if (typeof window === 'undefined') return;

  const state = useAuthStore.getState();
  let needsUpdate = !state.accessToken;
  if (!needsUpdate) {
    const user = state.user;
    needsUpdate = !user?.roles || !Array.isArray(user.roles) || user.roles.length === 0
      || !user?.menuPerms || Object.keys(user.menuPerms).length === 0;
  }

  if (needsUpdate) {
    // Dev-mode full menu permissions — covers all menuCodes in site-meta.tsx
    const fullGrant = { ops: ['create', 'read', 'update', 'delete'], df: [], cols: '*' };
    const devMenuPerms: Record<string, typeof fullGrant> = {
      // IAM
      'iam:users': fullGrant,
      'iam:roles': fullGrant,
      'iam:operation-logs': fullGrant,
      // Platform MDM & Tenant MDM
      'mdm:items': fullGrant,
      'mdm:process-mgmt': fullGrant,
      'mdm:units-of-measure': fullGrant,
      'mdm:boms': fullGrant,
      // OMS
      'pane-order:sales-orders': fullGrant,
      'pane-order:ai-recognize': fullGrant,
      'pane-order:samples': fullGrant,
      'pane-order:partner-ledgers': fullGrant,
      // PMS
      'prod:production-orders': fullGrant,
      'prod:optimization': fullGrant,
      'prod:outsource-orders': fullGrant,
      'prod:production-records': fullGrant,
      'prod:order-progress': fullGrant,
      'prod:production-settings': fullGrant,
      'prod:label-templates': fullGrant,
      'prod:optimize-params': fullGrant,
      'prod:project-progress': fullGrant,
    };

    const devUser = {
      id: 'test-user',
      username: 'admin',
      realName: '平台管理员',
      roles: [
        { id: 'role-platform-admin', code: 'platform_admin', scope: 'platform', name: '平台管理员' },
      ],
      menuPerms: devMenuPerms,
    };

    // Directly set zustand in-memory state; avoid localStorage to comply with security policy
    useAuthStore.setState({ accessToken: DEV_TOKEN, user: devUser });
  }
}

function setupDevAuth() {
  ensureDevToken();
  // Re-apply dev token after zustand persist finishes async hydration (if not already done)
  if (!useAuthStore.persist.hasHydrated()) {
    useAuthStore.persist.onFinishHydration(() => ensureDevToken());
  }
}

// ── Module-level side effect: set dev auth state before any component render ──
// This runs when the module is first imported (at page load), guaranteeing the
// zustand store has correct dev auth state before React starts rendering.
if (SKIP_AUTH) {
  setupDevAuth();
}

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SiteProvider config={adminSiteConfig}>
      {children}
    </SiteProvider>
  );
}
