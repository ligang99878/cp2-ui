'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode,
} from 'react';
import type { ThemeConfig } from 'antd';
import {
  buildAgGridTheme,
  DEFAULT_BASE_THEME,
} from '../styles/ag-grid-theme';
import type { AgGridBaseTheme, AgGridConfigOverrides } from '../stores/ag-grid-config.store';
import {
  designTokens as defaultTokens,
  syncCssVariables,
  type DesignTokens,
} from '../styles/design-tokens';
import { buildAntdTheme } from '../styles/theme';
import { useAuthStore } from '../stores/auth.store';
import { useThemeSettingsStore } from '../stores/theme-settings.store';
import { useAgGridConfigStore } from '../stores/ag-grid-config.store';
import { useSiteConfig } from './SiteConfigContext';
import { appearancePresets, type AppearanceMode } from '../styles/appearance-presets';

// ── Types ────────────────────────────────────────────────────────────

/** Shape of a theme config record from the API */
interface ThemeConfigRecord {
  id: string;
  themeName: string;
  description?: string | null;
  themeParams: Record<string, unknown>;
  isDefault: boolean;
  isActive: boolean;
}

interface ThemeContextValue {
  /** Current merged design tokens (defaults + remote overrides) */
  tokens: DesignTokens;
  /** Ant Design ThemeConfig built from current tokens */
  antdTheme: ThemeConfig;
  /** AG Grid theme object built from current tokens */
  agTheme: ReturnType<typeof buildAgGridTheme>;
  /** Current AG Grid base theme name */
  agBaseTheme: AgGridBaseTheme;
  /** Whether the remote theme is still loading */
  loading: boolean;
  /** The active theme config record, if any */
  activeConfig: ThemeConfigRecord | null;
  /** Imperatively refresh theme from API */
  refresh: () => void;
  /** Current appearance mode（外观模式：light / dark / industrial） */
  appearance: AppearanceMode;
  /** Switch appearance mode（切换外观模式） */
  setAppearance: (mode: AppearanceMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// ── Build helpers (pure functions) ──────────────────────────────────
// buildAntdTheme 请使用 theme.ts 中的唯一构建源

function buildAgTheme(
  tokens: DesignTokens,
  appearance: AppearanceMode = 'light',
  agConfig?: AgGridConfigOverrides | null,
) {
  // 将 merged tokens 转为 override 格式传入 buildAgGridTheme
  // buildAgGridTheme 内部会 mergeDesignTokens，此处传入整个 tokens 作为 overrides
  return buildAgGridTheme(tokens as unknown as Record<string, unknown>, appearance, agConfig);
}

/**
 * 将 #RRGGBB 形式的 hex 颜色转换为 rgba 字符串。
 * 仅在输入是合法 6 位 hex 时调用，调用方需先校验。
 */
function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ── Provider ────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { apiClient } = useSiteConfig();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [activeConfig, setActiveConfig] = useState<ThemeConfigRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  // Fetch the default active theme from backend
  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      setActiveConfig(null);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    async function fetchTheme() {
      try {
        setLoading(true);
        const res = await apiClient.get('/theme-configs', {
          params: { isDefault: true, isActive: true, pageSize: 1 },
        });
        const items = res.data?.data ?? [];
        if (!cancelled && Array.isArray(items) && items.length > 0) {
          setActiveConfig(items[0] as ThemeConfigRecord);
        }
      } catch {
        // API failure → keep defaults (graceful degradation)
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchTheme();
    return () => {
      cancelled = true;
    };
  }, [apiClient, refreshKey, accessToken]);

  // Local overrides from ThemeSettings store (persisted to localStorage)
  const localOverrides = useThemeSettingsStore((s) => s.overrides);
  const componentOverrides = useThemeSettingsStore((s) => s.componentOverrides);
  // Appearance mode（外观模式）— 持久化在 theme-settings store
  const appearance = useThemeSettingsStore((s) => s.appearance);
  const setAppearance = useThemeSettingsStore((s) => s.setAppearance);

  // Merge tokens: defaults → appearance preset → remote config → local overrides (highest priority)
  const tokens = useMemo<DesignTokens>(() => {
    const remoteParams = (activeConfig?.themeParams ?? {}) as Record<string, unknown>;
    const hasLocal = localOverrides && Object.keys(localOverrides).length > 0;
    const combined = hasLocal ? { ...remoteParams, ...localOverrides } : remoteParams;

    // Step 1: 应用 appearance preset 到默认 tokens（仅非 light 模式，保证 light 默认行为与改造前一致）
    let appearanceBase: DesignTokens = defaultTokens;
    if (appearance !== 'light') {
      const preset = appearancePresets[appearance];
      appearanceBase = {
        ...defaultTokens,
        // 背景表面（background / surface）
        background: preset.bg,
        bgContainer: preset.bg,
        bgElevated: preset.bg,
        bgPage: preset.surface,
        layer01: preset.surface,
        // 文本（text）
        textPrimary: preset.fg,
        // 主品牌色（brand / interactive / link / button）
        brand60: preset.primary,
        interactive: preset.primary,
        linkPrimary: preset.primary,
        buttonPrimary: preset.primary,
        buttonTertiary: preset.primary,
        // 强调色（accent → 图标 / 边框 / focus）
        iconInteractive: preset.accent,
        borderInteractive: preset.accent,
        focus: preset.accent,
        // 边框（border）
        borderDefault: preset.border,
        // 浅色品牌底（primaryTint → hover / selected 背景）
        backgroundHover: preset.primaryTint,
        bgHover: preset.primaryTint,
        layerHover01: preset.primaryTint,
      } as DesignTokens;
    }

    // Step 2: 将 remote + local overrides 合并到 appearanceBase 之上
    // 注：mergeDesignTokens 固定起点为 defaultTokens，无法承载 appearanceBase，故内联实现合并
    let base: DesignTokens;
    if (Object.keys(combined).length > 0) {
      const merged = { ...appearanceBase } as Record<string, unknown>;
      for (const key of Object.keys(combined)) {
        if (
          key in defaultTokens &&
          combined[key] !== undefined &&
          combined[key] !== null
        ) {
          merged[key] = combined[key];
        }
      }
      base = merged as DesignTokens;
    } else {
      base = appearanceBase;
    }

    // 当用户覆盖了 interactive（品牌主色）且为有效 6 位 hex 时，
    // 自动从该色值派生 brand alpha variants（透明度变体）以及一组语义引用 token，
    // 避免静态 rgba(15,23,42,*) 与新品牌色不联动；用户单独覆盖的 key 优先保留。
    const ic = base.interactive;
    if (
      ic !== defaultTokens.interactive &&
      typeof ic === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(ic)
    ) {
      const patch: Record<string, string> = {};
      if (!('brandSelectedDark' in combined)) patch.brandSelectedDark = hexToRgba(ic, 0.35);
      if (!('brandSelectedDarkHover' in combined))
        patch.brandSelectedDarkHover = hexToRgba(ic, 0.45);
      if (!('brandShadowLight' in combined)) patch.brandShadowLight = hexToRgba(ic, 0.12);
      if (!('brandShadowMedium' in combined)) patch.brandShadowMedium = hexToRgba(ic, 0.20);
      // 关联语义 token（focus/link/border/icon/button）默认引用 interactive，
      // 在用户未单独覆盖时同步指向新品牌色。
      if (!('focus' in combined)) patch.focus = ic;
      if (!('linkPrimary' in combined)) patch.linkPrimary = ic;
      if (!('borderInteractive' in combined)) patch.borderInteractive = ic;
      if (!('iconInteractive' in combined)) patch.iconInteractive = ic;
      if (!('buttonPrimary' in combined)) patch.buttonPrimary = ic;
      if (!('buttonTertiary' in combined)) patch.buttonTertiary = ic;

      if (Object.keys(patch).length > 0) {
        return { ...base, ...patch } as DesignTokens;
      }
    }
    return base;
  }, [activeConfig, localOverrides, appearance]);

  // Build Ant Design theme config — merge component-level overrides into the static theme
  const antdTheme = useMemo(() => {
    const base = buildAntdTheme(tokens, appearance);
    if (Object.keys(componentOverrides).length === 0) return base;
    // antd 的 components 类型为精确的组件映射，动态 string 索引需要 as 断言
    const mergedComponents = { ...base.components } as Record<
      string,
      Record<string, string | number> | undefined
    >;
    for (const [compName, tokenMap] of Object.entries(componentOverrides)) {
      if (Object.keys(tokenMap).length === 0) continue;
      mergedComponents[compName] = { ...(mergedComponents[compName] ?? {}), ...tokenMap };
    }
    return { ...base, components: mergedComponents as typeof base.components };
  }, [tokens, componentOverrides, appearance]);

  // AG Grid 专属配置（独立 Store，与全局 token 隔离）
  const agConfig = useAgGridConfigStore((s) => s.config);

  // Build AG Grid theme
  const agTheme = useMemo(() => buildAgTheme(tokens, appearance, agConfig), [tokens, appearance, agConfig]);
  const agBaseTheme = agConfig?.baseTheme ?? DEFAULT_BASE_THEME;

  // Sync CSS variables whenever tokens or appearance change
  // 顺序：先注入 design-tokens 衍生的 CSS 变量，再注入 --seed-* 外观语义变量
  // （--seed-* 命名空间与 design-tokens.generateCssVariables 输出无重叠，无覆盖风险）
  useEffect(() => {
    syncCssVariables(tokens);
    if (typeof document === 'undefined') return;
    const preset = appearancePresets[appearance];
    const root = document.documentElement;
    root.style.setProperty('--seed-bg', preset.bg);
    root.style.setProperty('--seed-fg', preset.fg);
    root.style.setProperty('--seed-surface', preset.surface);
    root.style.setProperty('--seed-primary', preset.primary);
    root.style.setProperty('--seed-accent', preset.accent);
    root.style.setProperty('--seed-border', preset.border);
    root.style.setProperty('--seed-primary-tint', preset.primaryTint);
    root.style.setProperty('--seed-radius', `${tokens.borderRadius}px`);
    root.style.setProperty('--seed-spacing', `${tokens.spacing05}px`);
    root.style.setProperty(
      '--seed-fg-muted',
      `color-mix(in srgb, ${preset.fg} 60%, transparent)`,
    );
    root.style.setProperty(
      '--seed-fg-subtle',
      `color-mix(in srgb, ${preset.fg} 40%, transparent)`,
    );
  }, [tokens, appearance]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      tokens,
      antdTheme,
      agTheme,
      agBaseTheme,
      loading,
      activeConfig,
      refresh,
      appearance,
      setAppearance,
    }),
    [tokens, antdTheme, agTheme, agBaseTheme, loading, activeConfig, refresh, appearance, setAppearance],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// ── Hook ─────────────────────────────────────────────────────────────

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

export { ThemeContext, type ThemeContextValue, type ThemeConfigRecord };
