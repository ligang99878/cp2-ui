'use client';

import React, { createContext, useContext, type ReactNode } from 'react';
import type { AxiosInstance } from 'axios';
import type { DomainScope } from '../stores/domain.store';

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  tab: { key: string; label: string; componentKey: string };
  /** Permission menu code for filtering (e.g. 'users'). If set, user must have this menu access. */
  menuCode?: string;
}

/** A visual sub-group header within a MenuGroup's items list (ItemGroup pattern). */
export interface MenuItemGroup {
  type: 'group';
  label: string;
}

/** A menu entry is either a clickable MenuItem or a visual sub-group header. */
export type MenuEntry = MenuItem | MenuItemGroup;

export interface MenuGroup {
  key: string;
  label: string;
  icon: ReactNode;
  items: MenuEntry[];
  /** When items is empty, clicking the group title opens this tab */
  tab?: { key: string; label: string; componentKey: string };
  /** Domain scope - when domainMode is active, menus are filtered by scope */
  scope?: DomainScope;
  /** When set, clicking the menu group navigates to this URL path (router.push) instead of opening a tab. Used for cross-layout navigation. */
  navigateTo?: string;
}

export interface TabDefinition {
  key: string;
  label: string;
  componentKey: string;
  params?: Record<string, string>;
}

export interface PageComponentDescriptor {
  /** componentKey used in tabRegistry, e.g. 'UsersPage' */
  key: string;
  /** Import path relative to sub-app src root, e.g. 'components/pages/UsersPage' */
  importPath: string;
  /** Whether this page component receives an id prop (detail pages) */
  hasIdParam?: boolean;
}

export interface SubAppMeta {
  menuGroups: MenuGroup[];
  pathToTab: (pathname: string) => TabDefinition | null;
  tabToPath: (key: string) => string;
  pageComponents: PageComponentDescriptor[];
  systemCode?: string;
}

export interface DomainDef {
  scope: DomainScope;
  label: string;
  description: string;
  icon: ReactNode;
}

export interface DomainModeConfig {
  domains: DomainDef[];
}

export interface SiteConfig {
  /** Configured Axios instance for API calls */
  apiClient: AxiosInstance;
  /** Axios instance for IAM auth endpoints (login, select-identity). Falls back to apiClient if not set. */
  authApiClient?: AxiosInstance;
  /** Where to redirect when not authenticated. */
  loginPath: string;
  /** Site display name */
  siteName: string;
  /** Logo image src (collapsed sidebar) */
  logoSrc: string;
  /** Full logo image src (expanded sidebar) */
  logoFullSrc: string;
  /** Sidebar menu groups */
  menuGroups: MenuGroup[];
  /** Map of componentKey → React component */
  tabRegistry: Record<string, React.FC<{ id?: string }>>;
  /** Map URL pathname to a tab definition */
  pathToTab: (pathname: string) => TabDefinition | null;
  /** Map tab key to a URL path */
  tabToPath: (key: string) => string;
  /** System code for permission filtering (e.g. 'iam'). If set, menus are filtered by menuPerms. */
  systemCode?: string;
  /** Extra content rendered in the top-bar right area (before user avatar). E.g. notification bell. */
  headerExtra?: ReactNode;

  /** Domain mode configuration - when set, sidebar shows a domain switcher */
  domainMode?: DomainModeConfig;

  /** Set of componentKeys that render fullbleed (no padding, no breadcrumb). Layout reads this to apply styles top-down. */
  fullbleedKeys?: ReadonlySet<string>;

  /** When true, only one page is active at a time (no tab bar, breadcrumb navigation instead). Default: false */
  singlePageMode?: boolean;
}

const SiteConfigContext = createContext<SiteConfig | null>(null);

export function SiteConfigProvider({
  config,
  children,
}: {
  config: SiteConfig;
  children: ReactNode;
}) {
  return (
    <SiteConfigContext.Provider value={config}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfig {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    throw new Error('useSiteConfig must be used within a SiteConfigProvider');
  }
  return ctx;
}
