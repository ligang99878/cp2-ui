/**
 * Ant Design v6 原生主题配置（唯一基座）
 *
 * - 由 DynamicAntdProvider 消费，作为全站主题的 base layer（基础层）
 * - 远端配置通过浅合并覆盖 token / components
 * - 品牌常量同时供 JS 组件直接引用（如 LoginForm、SideMenu）
 */
import type { ThemeConfig } from 'antd';

// ═══════════════════════════════════════════════════════════════════
// 品牌常量（Brand Constants）
// ═══════════════════════════════════════════════════════════════════

/** 品牌主色 */
export const BRAND_PRIMARY = '#0078d4';

/** Logo 统一品牌色 */
export const BRAND_LOGO_COLOR = '#0078d4';

/** 品牌字体族 */
export const BRAND_FONT_FAMILY =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', 'Noto Sans SC', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji'";

/** 等宽字体族 */
export const BRAND_FONT_FAMILY_MONO =
  "'JetBrains Mono', 'Fira Code', 'SF Mono', Menlo, Consolas, 'Courier New', monospace";

// ═══════════════════════════════════════════════════════════════════
// 侧栏布局常量（SideNav Layout Constants）
// ═══════════════════════════════════════════════════════════════════

/** 侧栏收起（rail）宽度 px */
export const SIDENAV_RAIL_WIDTH = 52;

/** 侧栏展开（flyout）宽度 px */
export const SIDENAV_FLYOUT_WIDTH = 200;

/** 侧栏 rail 背景色 */
export const SIDENAV_RAIL_BG = '#1d1d1d';

/** 侧栏 flyout 背景色 */
export const SIDENAV_FLYOUT_BG = '#1d1d1d';

/** 侧栏图标尺寸 px */
export const SIDENAV_ICON_SIZE = 20;

/** 侧栏菜单项高度 px */
export const SIDENAV_ITEM_HEIGHT = 40;

/** 侧栏激活指示条宽度 px */
export const SIDENAV_ACTIVE_BAR_WIDTH = 3;

/** 侧栏文字色（白色底上的黑色文字） */
export const SIDENAV_TEXT_COLOR = 'rgba(0, 0, 0, 0.88)';

// ═══════════════════════════════════════════════════════════════════
// Ant Design ThemeConfig（主题配置对象）
// ═══════════════════════════════════════════════════════════════════

export const antdThemeConfig: ThemeConfig = {
  cssVar: { prefix: 'ant' },
  token: {
    colorPrimary: BRAND_PRIMARY,
    fontFamily: BRAND_FONT_FAMILY,
    fontFamilyCode: BRAND_FONT_FAMILY_MONO,
    borderRadius: 4,
  },
  components: {
    Layout: {
      siderBg: SIDENAV_RAIL_BG,
    },
    Button: {
      borderRadius: 4,
    },
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      itemSelectedBg: 'rgba(0, 120, 212, 0.25)',
      itemHoverBg: 'rgba(255, 255, 255, 0.08)',
    },
  },
};
