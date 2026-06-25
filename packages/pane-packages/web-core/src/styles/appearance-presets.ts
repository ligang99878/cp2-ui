/**
 * 外观模式预设（Appearance Presets）
 * 定义三套语义色值方案：亮色 / 深色 / 工业深沉
 * 这是系统多外观模式切换的数据源
 */

export type AppearanceMode = 'light' | 'dark' | 'industrial';

export interface AppearancePreset {
  bg: string;
  fg: string;
  surface: string;
  primary: string;
  accent: string;
  border: string;
  primaryTint: string;
}

export const appearancePresets: Record<AppearanceMode, AppearancePreset> = {
  light: {
    bg: '#ffffff',
    fg: '#1a1a1a',
    surface: '#f5f5f5',
    primary: '#0078D4',
    accent: '#0078D4',
    border: '#e8e8e8',
    primaryTint: '#deebf7',
  },
  dark: {
    bg: '#141414',
    fg: '#f0f0f0',
    surface: '#1f1f1f',
    primary: '#1a86df',
    accent: '#1a86df',
    border: 'rgba(255,255,255,0.08)',
    primaryTint: '#1a2630',
  },
  industrial: {
    bg: '#f8f9fa',
    fg: '#212529',
    surface: '#e9ecef',
    primary: '#006cbd',
    accent: '#006cbd',
    border: '#ced4da',
    primaryTint: '#deebf7',
  },
};

/** 预设 UI 元数据 */
export const APPEARANCE_OPTIONS = [
  { id: 'light' as const, label: '亮色模式', icon: '☀' },
  { id: 'dark' as const, label: '深色模式', icon: '☾' },
  { id: 'industrial' as const, label: '工业深沉', icon: '⚙' },
];
