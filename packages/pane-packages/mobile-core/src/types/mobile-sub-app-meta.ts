import type { MobilePageRouteInfo } from './mobile-page-route-info';

export interface MobileMenuItem {
  key: string;
  route: string;
  path: string;
  label: string;
  hasIdParam?: boolean;
}

export interface MobileMenuGroup {
  key: string;
  label: string;
  iconName?: string;
  items: MobileMenuItem[];
}

export interface MobilePageDescriptor {
  key: string;
  route: string;
  label: string;
  hasIdParam?: boolean;
}

export interface MobileSubAppMeta {
  menuGroups: MobileMenuGroup[];
  pageDescriptors: MobilePageDescriptor[];
  pathToRoute: (path: string) => string | undefined;
}

/** Helper to create a MobileMenuItem from the pages registry. */
export function mobileMenuItem(
  pages: Record<string, MobilePageRouteInfo>,
  pageKey: string,
): MobileMenuItem {
  const info = pages[pageKey]!;
  return {
    key: pageKey,
    route: info.route,
    path: info.path,
    label: info.label,
    hasIdParam: info.hasIdParam,
  };
}

/** Build a path-to-route lookup function. */
export function buildMobileRouteFns(
  pages: Record<string, MobilePageRouteInfo>,
): { pathToRoute: (path: string) => string | undefined } {
  const pathMap = new Map<string, string>();
  for (const [, info] of Object.entries(pages)) {
    pathMap.set(info.path, info.route);
  }
  return {
    pathToRoute: (path: string) => pathMap.get(path),
  };
}
