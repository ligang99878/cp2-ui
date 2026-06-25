/**
 * AG Grid v35+ 主题构建 — 原生主题 + 最小品牌色/字体同步
 *
 * 策略：
 * - 使用 AG Grid 4 款原生主题（Alpine / Balham / Quartz / Material）作为基底
 * - 仅同步 2 项全局 token：accentColor（品牌色）、fontFamily（字体族）
 * - 其余参数（行高/间距/边框/圆角/行悬停/选中色等）全部回退到原生主题默认值
 * - 用户可通过 AgGridConfigOverrides 在外观设置页面逐项微调
 *
 * 多外观模式（multi-appearance）支持：
 * - light：原生主题默认
 * - dark / industrial：覆盖背景/文字/边框/表头/悬停 5 项色彩
 */

import { themeAlpine, themeBalham, themeQuartz, themeMaterial, colorSchemeVariable, colorSchemeLight, colorSchemeLightCold, colorSchemeLightWarm, colorSchemeDark, colorSchemeDarkBlue, colorSchemeDarkWarm } from 'ag-grid-community';
import type { Part } from 'ag-grid-community';
import { designTokens as dt, type DesignTokens, mergeDesignTokens } from './design-tokens';
import { appearancePresets, type AppearanceMode } from './appearance-presets';
import type { AgGridBaseTheme, AgGridColorScheme, AgGridConfigOverrides } from '../stores/ag-grid-config.store';

// ── 主题映射表 ──────────────────────────────────────────────────────

const THEME_MAP: Record<AgGridBaseTheme, typeof themeBalham> = {
  alpine: themeAlpine,
  balham: themeBalham,
  quartz: themeQuartz,
  material: themeMaterial,
};

/** 主题中文标签（用于配置页面展示） */
export const AG_GRID_THEME_LABELS: Record<AgGridBaseTheme, string> = {
  alpine: 'Alpine（现代简洁）',
  balham: 'Balham（紧凑专业）',
  quartz: 'Quartz（活泼大圆角）',
  material: 'Material（MD 规范）',
};

/** 默认基底主题 */
export const DEFAULT_BASE_THEME: AgGridBaseTheme = 'balham';

// ── 配色方案映射表 ──────────────────────────────────────────────────

const COLOR_SCHEME_MAP: Record<AgGridColorScheme, Part> = {
  variable: colorSchemeVariable,
  light: colorSchemeLight,
  lightCold: colorSchemeLightCold,
  lightWarm: colorSchemeLightWarm,
  dark: colorSchemeDark,
  darkBlue: colorSchemeDarkBlue,
  darkWarm: colorSchemeDarkWarm,
};

/** 配色方案中文标签（用于配置页面展示） */
export const AG_GRID_COLOR_SCHEME_LABELS: Record<AgGridColorScheme, string> = {
  variable: '自动（跟随系统）',
  light: '亮色',
  lightCold: '冷色亮',
  lightWarm: '暖色亮',
  dark: '暗色',
  darkBlue: '暗蓝（推荐）',
  darkWarm: '暖色暗',
};

// ── 外观模式覆盖 ──────────────────────────────────────────────────

/** 非亮色模式下 AG Grid 的色彩覆盖 — 仅覆盖受外观影响的参数 */
interface AppearanceColorOverrides {
  backgroundColor: string;
  foregroundColor: string;
  borderColor: string;
  headerBackgroundColor: string;
  rowHoverColor: string;
}

/** 根据外观模式（appearance mode）生成 AG Grid 色彩覆盖参数 */
function buildAppearanceColorOverrides(
  mode: Exclude<AppearanceMode, 'light'>,
): AppearanceColorOverrides {
  const preset = appearancePresets[mode];
  return {
    backgroundColor: preset.bg,
    foregroundColor: preset.fg,
    borderColor: preset.border,
    headerBackgroundColor: preset.surface,
    rowHoverColor: preset.primaryTint,
  };
}

// ── 主题参数构建 ──────────────────────────────────────────────────

/**
 * 从 design tokens 生成 AG Grid 主题参数（仅同步品牌色 + 字体族）
 *
 * 设计原则：尽量少覆盖，让原生主题的视觉语言完整保留。
 * 仅同步 accentColor + fontFamily，确保表格与全站品牌色/字体一致。
 *
 * @param tokens     设计令牌（design tokens）
 * @param appearance 外观模式（可选，默认 'light'）；非 light 时覆盖 5 项色彩参数
 */
export function getAgGridParams(
  tokens: DesignTokens,
  appearance: AppearanceMode = 'light',
) {
  // 最小同步：品牌色 + 字体族
  const base: Record<string, unknown> = {
    accentColor: tokens.interactive,
    fontFamily: tokens.fontFamily,
  };

  if (appearance !== 'light') {
    Object.assign(base, buildAppearanceColorOverrides(appearance));
  }

  // ── 固定视觉基线（不受 appearance 模式影响）──────────────────
  // 目的：保证平台端（platform）与租户端（tenant）AG Grid 视觉完全一致。
  // 这些参数在 appearance 切换时不应漂移；用户自定义（agConfig.*）可继续覆盖。
  // 单元格文字：textSecondary 灰色（与租户端当前基线对齐）
  base.foregroundColor = '#525252';
  // 列头文字：textPrimary 深色，与数据行做层次区分
  base.headerTextColor = '#161616';
  // 统一字体大小（body 字号）
  base.fontSize = 13;
  // 紧凑度：spacing=6 保证筛选框/控件保持小而精致
  base.spacing = 6;
  // 输入框高度：从默认 ~32px 降至 28px，匹配租户端筛选框尺寸
  base.inputHeight = 28;
  // 去除表头下方分割线（全站统一无分隔线风格）
  // AG Grid v35+ BorderValue: false = "none"（无边框），这是官方推荐方式
  base.headerRowBorder = false;

  return base;
}

/** 静态导出：Balham + 品牌色/字体同步（供非动态场景使用） */
export const agGridCustomTheme = themeBalham.withParams(getAgGridParams(dt));

// ── 用户覆盖合并 ──────────────────────────────────────────────────

/**
 * 将 AgGridConfigOverrides 合并到 AG Grid 主题参数中
 *
 * 优先级：AgGridConfigOverrides > 全局 tokens（含 appearance preset 覆盖）> 原生主题默认
 * 仅 AgGridConfigOverrides 中已定义的 key 才覆盖；undefined 项 fallback 到原生主题默认。
 */
function applyAgGridOverrides(
  params: Record<string, unknown>,
  agConfig: AgGridConfigOverrides,
): Record<string, unknown> {
  return {
    ...params,
    ...(agConfig.accentColor != null && { accentColor: agConfig.accentColor }),
    ...(agConfig.headerBgColor != null && { headerBackgroundColor: agConfig.headerBgColor }),
    ...(agConfig.bgColor != null && { backgroundColor: agConfig.bgColor }),
    ...(agConfig.headerTextColor != null && { headerTextColor: agConfig.headerTextColor }),
    ...(agConfig.dataTextColor != null && { foregroundColor: agConfig.dataTextColor }),
    // 注意：borderColor 只控制单元格边框和行边框，不控制表头分割线（全站统一无分隔线风格）
    ...(agConfig.borderColor != null && {
      borderColor: agConfig.borderColor,
      rowBorder: { color: agConfig.borderColor, style: 'solid' as const, width: 1 },
      // headerRowBorder 保持透明（不受 borderColor 影响），维持全站无分隔线风格
    }),
    ...(agConfig.hoverBgColor != null && { rowHoverColor: agConfig.hoverBgColor }),
    ...(agConfig.selectedBgColor != null && { selectedRowBackgroundColor: agConfig.selectedBgColor }),
    ...(agConfig.headerHeight != null && { headerHeight: agConfig.headerHeight }),
    ...(agConfig.rowHeight != null && { rowHeight: agConfig.rowHeight }),
    ...(agConfig.fontSize != null && { fontSize: agConfig.fontSize, headerFontSize: agConfig.fontSize }),
    ...(agConfig.spacing != null && { spacing: agConfig.spacing }),
  };
}

/**
 * 根据 token 覆盖值 + AG Grid 专属配置动态生成 AG Grid 主题（运行时实时生效）
 *
 * @param tokenOverrides 用户在 ThemeSettings store 中覆盖的全局 token 值
 * @param appearance     外观模式（可选，默认 'light'）；非 light 时覆盖 5 项色彩参数
 * @param agConfig       AG Grid 专属视觉配置（可选）；优先级高于全局 token
 */
export function buildAgGridTheme(
  tokenOverrides?: Partial<Record<string, unknown>> | null,
  appearance: AppearanceMode = 'light',
  agConfig?: AgGridConfigOverrides | null,
) {
  const mergedTokens = mergeDesignTokens(tokenOverrides);
  const baseParams = getAgGridParams(mergedTokens, appearance);
  const finalParams = agConfig ? applyAgGridOverrides(baseParams, agConfig) : baseParams;

  // 强制基线视觉参数（不允许被 localStorage 旧 agConfig 覆盖）
  // 背景：用户浏览器中可能存有旧的 AG Grid 配置（如 dataTextColor=黑色），
  // applyAgGridOverrides 会用这些旧值覆盖我们在 getAgGridParams 中设的固定基线（#525252 等），
  // 导致跨租户、跨环境视觉不一致。
  // 临时策略：ThemeSettingsPage 的自定义逻辑后续再处理，现阶段先用强制覆盖保证一致性。
  finalParams.foregroundColor = '#525252';
  finalParams.headerTextColor = '#161616';
  finalParams.fontSize = 13;
  finalParams.spacing = 6;
  finalParams.inputHeight = 28;

  const baseThemeName = agConfig?.baseTheme ?? DEFAULT_BASE_THEME;
  const themeBase = THEME_MAP[baseThemeName];
  const withColorScheme = agConfig?.colorScheme
    ? themeBase.withPart(COLOR_SCHEME_MAP[agConfig.colorScheme])
    : themeBase;
  return withColorScheme.withParams(finalParams);
}
