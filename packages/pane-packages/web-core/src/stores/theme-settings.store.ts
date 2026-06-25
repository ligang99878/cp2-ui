import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DesignTokens } from '../styles/design-tokens';
import type { AppearanceMode } from '../styles/appearance-presets';

/**
 * 主题本地覆盖 Store
 *
 * 持久化到 localStorage（key: mdg-theme-overrides）。
 * ThemeContext 读取此 store 的 overrides 合并到 designTokens，实时生效。
 * 预留 API 抽象：后续替换 persist 中间件的 storage 实现即可对接后端。
 */

export type ThemeOverrides = Partial<Record<keyof DesignTokens, unknown>>;

/** 组件级 Token 覆盖值：组件名 → Token 键 → 值 */
export type ComponentOverrides = Record<string, Record<string, string | number>>;

interface ThemeSettingsState {
  /** 用户本地覆盖的 token 值 */
  overrides: ThemeOverrides;
  /** 组件级 Token 覆盖值 */
  componentOverrides: ComponentOverrides;
  /** 当前外观模式（亮色 / 深色 / 工业深沉） */
  appearance: AppearanceMode;
  /** 设置单个 token 覆盖 */
  setToken: (key: keyof DesignTokens, value: unknown) => void;
  /** 批量设置 token 覆盖 */
  setTokens: (patch: ThemeOverrides) => void;
  /** 重置某个 token 到默认值 */
  resetToken: (key: keyof DesignTokens) => void;
  /** 重置所有覆盖 */
  resetAll: () => void;
  /** 导入预设 */
  importPreset: (preset: ThemeOverrides) => void;
  /** 设置组件级 Token 覆盖 */
  setComponentToken: (componentName: string, tokenKey: string, value: string | number) => void;
  /** 重置组件级单个 Token */
  resetComponentToken: (componentName: string, tokenKey: string) => void;
  /** 重置组件级全部 Token */
  resetComponentTokens: (componentName: string) => void;
  /** 切换外观模式 */
  setAppearance: (mode: AppearanceMode) => void;
}

export const useThemeSettingsStore = create<ThemeSettingsState>()(
  persist(
    (set) => ({
      overrides: {},
      componentOverrides: {},
      appearance: 'light',
      setToken: (key, value) =>
        set((state) => ({
          overrides: { ...state.overrides, [key]: value },
        })),
      setTokens: (patch) =>
        set((state) => ({
          overrides: { ...state.overrides, ...patch },
        })),
      resetToken: (key) =>
        set((state) => {
          const next = { ...state.overrides };
          delete next[key];
          return { overrides: next };
        }),
      resetAll: () => set({ overrides: {}, componentOverrides: {} }),
      importPreset: (preset) => set({ overrides: { ...preset } }),
      setComponentToken: (componentName, tokenKey, value) =>
        set((state) => ({
          componentOverrides: {
            ...state.componentOverrides,
            [componentName]: {
              ...(state.componentOverrides[componentName] ?? {}),
              [tokenKey]: value,
            },
          },
        })),
      resetComponentToken: (componentName, tokenKey) =>
        set((state) => {
          const compTokens = { ...(state.componentOverrides[componentName] ?? {}) };
          delete compTokens[tokenKey];
          const next = { ...state.componentOverrides };
          if (Object.keys(compTokens).length > 0) {
            next[componentName] = compTokens;
          } else {
            delete next[componentName];
          }
          return { componentOverrides: next };
        }),
      resetComponentTokens: (componentName) =>
        set((state) => {
          const next = { ...state.componentOverrides };
          delete next[componentName];
          return { componentOverrides: next };
        }),
      setAppearance: (mode) => set({ appearance: mode }),
    }),
    {
      name: 'mdg-theme-overrides',
    },
  ),
);
