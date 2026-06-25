import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** AG Grid 原生主题名称 */
export type AgGridBaseTheme = 'alpine' | 'balham' | 'quartz' | 'material';

/** AG Grid 原生配色方案（Color Scheme）名称 */
export type AgGridColorScheme =
  | 'variable'   // 跟随系统亮/暗模式自动切换
  | 'light'      // 中性亮色
  | 'lightCold'  // 冷色调亮色
  | 'lightWarm'  // 暖色调亮色
  | 'dark'       // 中性暗色
  | 'darkBlue'   // 暗蓝色（官网推荐）
  | 'darkWarm';  // 暖色调暗色

/**
 * AG Grid 视觉配置覆盖值
 *
 * 与全局 DesignTokens 完全隔离，修改这些值只会影响 AG Grid 表格外观，
 * 不会污染 antd 全局 UI（按钮、链接、菜单等）。
 *
 * 当某项值为 undefined 时，AG Grid 主题构建会 fallback 到全局 token 默认值。
 */
export interface AgGridConfigOverrides {
  /** 原生主题基底，默认 balham（紧凑高密度） */
  baseTheme?: AgGridBaseTheme;
  /** 原生配色方案，默认不设置（使用主题默认配色） */
  colorScheme?: AgGridColorScheme;
  // 尺寸与密度
  rowHeight?: number;
  headerHeight?: number;
  fontSize?: number;
  spacing?: number;
  // 颜色（AG Grid 专属，不与全局 token 共享 key）
  accentColor?: string;
  headerBgColor?: string;
  bgColor?: string;
  headerTextColor?: string;
  dataTextColor?: string;
  borderColor?: string;
  hoverBgColor?: string;
  selectedBgColor?: string;
}

interface AgGridConfigStore {
  config: AgGridConfigOverrides;
  /** 设置单项配置 */
  setConfig: (key: keyof AgGridConfigOverrides, value: AgGridConfigOverrides[keyof AgGridConfigOverrides]) => void;
  /** 批量设置配置（用于预设导入） */
  setConfigs: (patch: AgGridConfigOverrides) => void;
  /** 重置单项配置 */
  resetConfigKey: (key: keyof AgGridConfigOverrides) => void;
  /** 重置全部配置 */
  resetConfig: () => void;
}

const DEFAULT_CONFIG: AgGridConfigOverrides = {};

export const useAgGridConfigStore = create<AgGridConfigStore>()(
  persist(
    (set) => ({
      config: DEFAULT_CONFIG,
      setConfig: (key, value) =>
        set((state) => ({ config: { ...state.config, [key]: value } })),
      setConfigs: (patch) =>
        set((state) => ({ config: { ...state.config, ...patch } })),
      resetConfigKey: (key) =>
        set((state) => {
          const next = { ...state.config };
          delete next[key];
          return { config: next };
        }),
      resetConfig: () => set({ config: DEFAULT_CONFIG }),
    }),
    { name: 'mdg-ag-grid-config' },
  ),
);
