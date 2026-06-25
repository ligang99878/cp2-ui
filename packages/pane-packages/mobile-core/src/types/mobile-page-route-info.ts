/**
 * Route information for a mobile page.
 * Used by shell-pages.ts (SSOT) and site-meta.ts.
 */
export interface MobilePageRouteInfo {
  /** Taro page route (e.g., 'pages/home/index') */
  route: string;
  /** H5 browser path (e.g., '/home') */
  path: string;
  /** Display label for menus and breadcrumbs */
  label: string;
  /** Whether this route expects an ID parameter */
  hasIdParam?: boolean;
}
