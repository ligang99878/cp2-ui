import type { TabDefinition, MenuItem } from '../context/SiteConfigContext';
import type { ComponentType, FC } from 'react';

// ── Types ────────────────────────────────────────────────────────

export interface PageRouteInfo {
  /** URL path pattern, e.g. '/items' or '/bom/:id' */
  path: string;
  /** Display label, e.g. '物料主数据' */
  label: string;
  /**
   * Dynamic import loader (for lazy-loading pages).
   *
   * 组件 props 类型声明为 `ComponentType<never>`：never 是 bottom type（底类型），
   * 在函数参数逆变（contravariance）规则下，任何具体 props（如 `{id: string}` /
   * `{params: Promise<...>}` / `{}`）的组件都能赋给该位置。运行时由 providers.tsx 等
   * 消费者在 `lazy()` 之后按 hasIdParam（hasIdParam 标志位）显式包装并传入正确 props。
   */
  load?: () => Promise<{ default: ComponentType<never> }>;
  /** Whether this page receives an id prop (detail pages) */
  hasIdParam?: boolean;
  /** Whether the page should fill the entire content area without padding (e.g. Dashboard) */
  fullbleed?: boolean;
}

// ── buildRouteFns ────────────────────────────────────────────────

/**
 * Auto-generate `pathToTab` and `tabToPath` from the pages registry.
 *
 * Pages with `hasIdParam: true` and a path like `/parent/:id` are treated as
 * detail pages and produce tab keys like `parent:detail:<id>`.
 */
export function buildRouteFns(
  pages: Record<string, PageRouteInfo>,
  options?: { rootPath?: string },
): {
  pathToTab: (pathname: string) => TabDefinition | null;
  tabToPath: (key: string) => string;
} {
  const rootPath = options?.rootPath ?? '/dashboard';

  // Pre-build lookup structures
  const simpleRoutes: Record<string, { componentKey: string; label: string }> = {};
  const paramRoutes: Array<{
    regex: RegExp;
    prefix: string;
    componentKey: string;
    label: string;
  }> = [];

  for (const [componentKey, desc] of Object.entries(pages)) {
    if (desc.hasIdParam) {
      // 支持任意参数名（:id / :packId / :tableName 等），并允许参数后带静态后缀
      // 1) 先转义路径中的正则特殊字符，再把 :paramName 替换为捕获组
      const escaped = desc.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pathRegexStr = escaped.replace(/:[a-zA-Z_]\w*/g, '([^/]+)');
      // 2) prefix 取首个参数之前的静态前缀，作为 tab key 前缀（保持与 :id 场景一致）
      const firstParamIdx = desc.path.indexOf('/:');
      const base = firstParamIdx >= 0 ? desc.path.slice(0, firstParamIdx) : desc.path;
      paramRoutes.push({
        regex: new RegExp(`^${pathRegexStr}$`),
        prefix: base.slice(1), // '/bom' → 'bom'
        componentKey,
        label: desc.label,
      });
    } else {
      simpleRoutes[desc.path] = { componentKey, label: desc.label };
    }
  }

  function pathToTab(pathname: string): TabDefinition | null {
    // Root redirects to the configured default path
    if (pathname === '/') {
      const def = simpleRoutes[rootPath];
      if (def) {
        return { key: rootPath.slice(1), label: def.label, componentKey: def.componentKey };
      }
    }

    // Simple exact match
    const simple = simpleRoutes[pathname];
    if (simple) {
      return { key: pathname.slice(1), label: simple.label, componentKey: simple.componentKey };
    }

    // Parameterised detail routes
    for (const route of paramRoutes) {
      const m = pathname.match(route.regex);
      if (m) {
        const id = m[1]!;
        return {
          key: `${route.prefix}:detail:${id}`,
          label: route.label,
          componentKey: route.componentKey,
          params: { id },
        };
      }
    }

    return null;
  }

  function tabToPath(key: string): string {
    const detailMatch = key.match(/^(.+?):detail:(.+)$/);
    if (detailMatch) return `/${detailMatch[1]}/${detailMatch[2]}`;
    return `/${key}`;
  }

  return { pathToTab, tabToPath };
}

// ── menuItem helper ──────────────────────────────────────────────

/**
 * Create a `MenuItem` from a page key in the pages registry.
 *
 * Derives `key`, `label`, and `tab` from the page descriptor,
 * so menu definitions stay in sync with the pages registry.
 */
export function menuItem<P extends Record<string, PageRouteInfo>>(
  pages: P,
  componentKey: keyof P & string,
  menuCode?: string,
): MenuItem {
  const page = pages[componentKey];
  if (!page) {
    throw new Error(
      `[menuItem] Page "${componentKey}" not found in pages registry`,
    );
  }
  const key = page.path.replace(/\/:id$/, '').slice(1);
  return {
    key,
    label: page.label,
    ...(menuCode !== undefined ? { menuCode } : {}),
    tab: { key, label: page.label, componentKey },
  };
}

// ── buildStandaloneTabRegistry ───────────────────────────────────

/**
 * @deprecated Use lazy-loading via `pages` registry `load` function instead.
 * This function will be removed in a future release.
 *
 * Build a `tabRegistry` for standalone sub-app mode from pre-imported
 * page components and the pages registry.
 *
 * `components` is a map of componentKey → eagerly-imported React component.
 * The `hasIdParam` flag from the pages registry determines whether the
 * wrapper passes `id` to the component.
 */
export function buildStandaloneTabRegistry(
  pages: Record<string, PageRouteInfo>,
  components: Record<string, ComponentType<Record<string, unknown>>>,
): Record<string, FC<{ id?: string; [key: string]: unknown }>> {
  const registry: Record<string, FC<{ id?: string; [key: string]: unknown }>> = {};
  for (const [key, Comp] of Object.entries(components)) {
    const desc = pages[key];
    if (desc?.hasIdParam) {
      const DetailWrapper: FC<{ id?: string; [key: string]: unknown }> = ({ id, ...rest }) => <Comp id={id!} {...rest} />;
      DetailWrapper.displayName = `Detail(${key})`;
      registry[key] = DetailWrapper;
    } else {
      const PageWrapper: FC<{ id?: string; [key: string]: unknown }> = (props) => <Comp {...props} />;
      PageWrapper.displayName = `Page(${key})`;
      registry[key] = PageWrapper;
    }
  }
  return registry;
}
