/**
 * Design Tokens — MDM UI 规范 v1.3 (#0078d4)
 *
 * 唯一 token 源。主品牌色 #0078d4（微软蓝），对齐 MDM UI 规范 v1.3。
 * 字体保留 Inter Variable（x-height 优于 IBM Plex Sans，UI 可读性更佳）。
 * antd theme.ts、AG Grid 主题、globals.css 均从此对象读取。
 *
 * 命名规范：
 * - 品牌色阶使用 brand10→brand100（OKLCH 派生）
 * - 色阶使用 Carbon 10 步命名（gray10→gray100, blue10→blue100）
 * - 语义 token 引用色阶值（textPrimary = gray100 = #161616）
 * - 间距使用 Carbon spacing scale（spacing01→spacing10）
 * - 字体使用 Carbon Productive type token 绑定
 * - 兼容别名保留旧 key（标记为弃用），渐进迁移不破坏现有组件
 */
export const designTokens = {
  // ══════════════════════════════════════════════════════════════════
  // ── 品牌色阶（Brand Blue 10-Step Scale）──────────────────
  // ══════════════════════════════════════════════════════════════════

  brand10: '#deebf7',
  brand20: '#b4d6ec',
  brand30: '#7fbae0',
  brand40: '#4a9dd4',
  brand50: '#1a86df',
  brand60: '#0078d4',   // ★ 主品牌色（唯一人工决策点 — 微软蓝）
  brand70: '#006cbd',
  brand80: '#005ba1',
  brand90: '#00487e',
  brand100: '#00355d',

  // ══════════════════════════════════════════════════════════════════
  // ── 色阶系统（Carbon v11 10-Step Scales）──────────────────────────
  // ══════════════════════════════════════════════════════════════════

  // ── Gray Scale ──
  gray10: '#f3f3f3',
  gray20: '#e0e0e0',
  gray30: '#c6c6c6',
  gray40: '#a8a8a8',
  gray50: '#8d8d8d',
  gray60: '#6f6f6f',
  gray70: '#525252',
  gray80: '#393939',
  gray90: '#262626',
  gray100: '#161616',

  // ── Blue Scale (Interactive) ──
  blue10: '#edf5ff',
  blue20: '#d0e2ff',
  blue30: '#a6c8ff',
  blue40: '#78a9ff',
  blue50: '#4589ff',
  blue60: '#0f62fe',
  blue70: '#0043ce',
  blue80: '#002d9c',
  blue90: '#001d6c',
  blue100: '#001141',

  // ── Support / Status Colors ──
  supportError: '#da1e28',
  supportSuccess: '#198038',
  supportWarning: '#f1c21b',
  supportInfo: '#0f62fe',       // info 必须保持蓝色（UI规范 §2.3）
  supportErrorBg: '#ffeceb',
  supportSuccessBg: '#e8f6ec',
  supportWarningBg: '#fdf6dd',
  supportInfoBg: '#ebf2ff',
  supportErrorBorder: 'rgba(218,30,40,0.30)',
  supportWarningBorder: 'rgba(241,194,27,0.45)',

  // ══════════════════════════════════════════════════════════════════
  // ── 语义 Token（Brand Blue Theme）───────────────────────────
  // ══════════════════════════════════════════════════════════════════

  // Background（§2.4 表面色）
  background: '#ffffff',
  backgroundHover: 'rgba(0,120,212,0.05)',
  layer01: '#f0f2f5',
  layer02: '#ffffff',
  layerHover01: 'rgba(0,120,212,0.05)',
  layerSelected01: 'rgba(0,120,212,0.06)',
  overlayBg: 'rgba(22, 22, 22, 0.5)',

  // Surface（§2.4）
  bgPage: '#f0f2f5',
  bgContainer: '#ffffff',
  bgElevated: '#ffffff',
  bgSubtle: '#fafbfd',
  bgHover: 'rgba(0,120,212,0.05)',
  bgSelected: 'rgba(0,120,212,0.06)',

  // Text
  textPrimary: '#161616',
  textSecondary: '#525252',
  textPlaceholder: '#a8a8a8',
  textHelper: '#6f6f6f',
  textOnColor: '#ffffff',
  textDisabled: '#c6c6c6',

  // Link
  linkPrimary: '#0078d4',
  linkPrimaryHover: '#006cbd',

  // Icon
  iconPrimary: '#161616',
  iconSecondary: '#525252',
  iconDisabled: '#c6c6c6',
  iconInteractive: '#0078d4',

  // Border（§2.5）
  borderSubtle: '#eef1f6',
  borderDefault: '#e6eaf0',
  borderStrong: '#d8dde6',
  borderStrongest: '#8d8d8d',
  borderInteractive: '#0078d4',
  borderDisabled: '#c6c6c6',

  // Interactive
  interactive: '#0078d4',
  interactiveHover: '#006cbd',
  interactiveActive: '#005ba1',

  // Focus
  focus: '#0078d4',

  // Button（§8.1）
  buttonPrimary: '#0078d4',
  buttonPrimaryHover: '#006cbd',
  buttonPrimaryActive: '#005ba1',
  buttonSecondary: '#393939',
  buttonSecondaryHover: '#4c4c4c',
  buttonTertiary: '#0078d4',
  buttonTertiaryHover: '#006cbd',

  // Field
  field01: '#f3f3f3',
  field02: '#ffffff',
  fieldBorder: '#8d8d8d',

  // Selection
  highlight: '#b4d6ec',
  rowHover: 'rgba(0, 120, 212, 0.05)',
  rowSelected: 'rgba(0, 120, 212, 0.06)',

  // ── Brand Alpha Variants（brand-60 派生，单一来源）──
  // 用于深色底上的选中态、focus shadow、primary shadow。
  // 改 brand60 后，所有 brand* 变体保持视觉同源（手动派生，避免 color-mix 兼容性顾虑）。
  brandSelectedDark: 'rgba(0, 120, 212, 0.35)',       // 深色底选中态背景
  brandSelectedDarkHover: 'rgba(0, 120, 212, 0.45)',  // 深色底选中态 hover
  brandShadowLight: 'rgba(0, 120, 212, 0.15)',        // focus 光环（3px shadow）
  brandShadowMedium: 'rgba(0, 120, 212, 0.22)',       // primary button shadow

  // ══════════════════════════════════════════════════════════════════
  // ── 字体排版（Carbon v11 Productive Type Set + Inter Variable）────
  // ══════════════════════════════════════════════════════════════════

  // Font Family
  fontFamily:
    '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontFamilyMono:
    '"SF Mono", SFMono-Regular, ui-monospace, Menlo, Monaco, Consolas, monospace',

  // Type Scale: 12 → 14 → 16 → 20 → 28 → 32 → 42 → 54
  fontSizeCaption: 12,
  fontSizeLabel: 12,
  fontSizeHelperText: 12,
  fontSizeBody: 13,
  fontSizeBodyLg: 16,
  /** @deprecated use `fontSizeCaption` — 同值 12px，caption 为规范小字体 token */
  fontSizeHeading01: 12,
  fontSizeHeading02: 14,
  fontSizeHeading03: 18,
  fontSizeHeading04: 20,
  fontSizeHeading05: 28,
  fontSizeHeading06: 32,
  fontSizeHeading07: 38,

  // Line Height (bound to font-size)
  lineHeightCaption: 16,
  lineHeightLabel: 16,
  lineHeightBody: 18,
  lineHeightBodyCompact: 18,
  lineHeightBodyLg: 24,
  lineHeightHeading01: 20,
  lineHeightHeading02: 24,
  lineHeightHeading03: 24,
  lineHeightHeading04: 28,
  lineHeightHeading05: 32,
  lineHeightHeading06: 40,
  lineHeightHeading07: 48,

  // Font Weight (3 levels)
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightSemibold: 600,

  // Letter Spacing
  letterSpacingCaption: '0.32px',
  letterSpacingBody: '0.16px',
  letterSpacingHeading: '0px',

  // ══════════════════════════════════════════════════════════════════
  // ── 间距系统（Carbon Spacing Scale）──────────────────────────────
  // ══════════════════════════════════════════════════════════════════
  // 2 / 4 / 8 / 12 / 16 / 24 / 32 / 40 / 48 / 64

  spacing01: 2,
  spacing02: 4,
  /** 间距 — 半步（spacing01 与 spacing02 之间），用于紧凑 gap */
  spacing025: 3,
  spacing03: 8,
  spacing04: 12,
  spacing05: 16,
  spacing06: 24,
  spacing07: 32,
  spacing08: 40,
  spacing09: 48,
  spacing10: 64,

  // ══════════════════════════════════════════════════════════════════
  // ── 圆角（§5.1 圆角阶梯）──────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  borderRadius: 4,
  borderRadiusMd: 4,
  borderRadiusLg: 4,
  borderRadiusPopover: 4,
  borderRadiusModal: 4,
  borderRadiusPill: 9999,

  /** 圆角 — medium（语义别名，等同 borderRadiusMd） */
  radiusMd: 4,
  /** 圆角 — large（语义别名，等同 borderRadiusLg） */
  radiusLg: 4,
  /** 圆角 — extra-extra-small，用于色块指示器、pair badge 等微型元素 */
  radiusXxs: 2,
  /** 圆角 — medium-large，用于卡片、面板等容器；容器卡片统一纯平面 */
  radiusMdLg: 0,

  // ══════════════════════════════════════════════════════════════════
  // ── 控件尺寸（§8.1 按钮尺寸）──────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  heightSm: 28,
  heightMd: 37,
  heightLg: 46,

  // ══════════════════════════════════════════════════════════════════
  // ── 表格（AG Grid + Ant Design Table）──────────────────────────
  // AG Grid 专用 token — ProTable 使用 antd Table 原生 size 属性，这些 token 仅供 SimpleAgGrid 过渡期使用

  /** @deprecated AG Grid 专用 — ProTable 使用 antd Table 原生 size 属性 */ gridRowHeight: 40,
  /** @deprecated AG Grid 专用 — ProTable 使用 antd Table 原生 size 属性 */ gridHeaderHeight: 40,
  /** @deprecated AG Grid 专用 — ProTable 使用 antd Table 原生 size 属性 */ gridCondensedRowHeight: 32,
  /** @deprecated AG Grid 专用 — ProTable 使用 antd Table 原生 fontSize */ gridFontSize: 14,

  // ══════════════════════════════════════════════════════════════════
  // ── 阴影（§5.2 掺品牌色 4%）─────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  shadow01: '0 1px 2px rgba(30,144,255,0.04), 0 1px 3px rgba(0, 0, 0, 0.06)',
  shadow02: '0 2px 6px rgba(30,144,255,0.04), 0 8px 24px rgba(15, 22, 30, 0.06)',
  shadow03: '0 4px 8px rgba(30,144,255,0.04), 0 12px 24px rgba(15, 22, 30, 0.08)',
  /** 阴影 — 浮层（dropdown、sticky bar、preview 面板） */
  shadowFloat: '0 4px 12px rgba(30,144,255,0.04), 0 2px 6px rgba(15, 22, 30, 0.08)',
  /** 阴影 — 卡片级（image preview、glass label card） */
  shadowCard: '0 1px 3px rgba(0,0,0,0.05), 0 2px 8px rgba(30,144,255,0.03)',
  /** 阴影 — 显式无阴影（用于覆盖默认 shadow） */
  shadowNone: 'none',
  shadowOverlay: '0 8px 16px rgba(15, 22, 30, 0.06), 0 24px 48px rgba(15, 22, 30, 0.10)',
  shadowOverflow: '0 0 0 1px rgba(0, 0, 0, 0.03), 0 2px 8px rgba(0, 0, 0, 0.06)',

  // ══════════════════════════════════════════════════════════════════
  // ── 动效（Carbon Motion Tokens）───────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  durationFast01: '70ms',
  durationFast02: '110ms',
  durationModerate01: '150ms',
  durationModerate02: '240ms',
  durationSlow01: '400ms',
  durationSlow02: '700ms',

  easingStandard: 'cubic-bezier(0.2, 0, 0.38, 0.9)',
  easingEntrance: 'cubic-bezier(0, 0, 0.3, 1)',
  easingExit: 'cubic-bezier(0.4, 0.14, 1, 1)',

  // ══════════════════════════════════════════════════════════════════
  // ── Z-Index 分层 ──────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  zIndexDropdown: 1000,
  zIndexSticky: 1020,
  zIndexFixed: 1030,
  zIndexModalBackdrop: 1040,
  zIndexModal: 1050,
  zIndexPopover: 1060,
  zIndexTooltip: 1070,
  zIndexToast: 1080,

  // ══════════════════════════════════════════════════════════════════
  // ── 布局（结构性固定尺寸）───────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════

  sidebarWidth: 200,
  sidebarCollapsedWidth: 52,
  /** 内容区侧边栏面板宽度（分类树面板等） */
  panelSidebarWidth: 265,
  /** 面板容器背景色（侧栏 + 内容卡片） */
  panelBg: '#ffffff',
  headerHeight: 46,
  headerBg: 'linear-gradient(to right, #0b1b4e, #0d2883)',
  headerText: '#ffffff',
  headerMutedText: 'rgba(255, 255, 255, 0.85)',
  headerActionBg: 'rgba(255, 255, 255, 0.12)',
  headerActionHoverBg: 'rgba(255, 255, 255, 0.2)',
  headerUserHoverBg: 'rgba(255, 255, 255, 0.08)',
  headerLogoMaxHeight: 32,
  headerCollapsedLogoSize: 22,
  headerActionSize: 28,
  pageTabsMinHeight: 42,
  pageTabsBorderColor: '#f0f0f0',

  // ── 侧边栏主题 token（Sider Theme）──
  /** 侧边栏背景色（与顶栏一致的深蓝渐变） */
  siderBg: 'linear-gradient(180deg, #0b1b4e, #0d2883)',
  /** 侧边栏文字颜色（白色） */
  siderText: 'rgba(255, 255, 255, 0.9)',
  /** 侧边栏菜单项 hover 背景 */
  siderItemHoverBg: 'rgba(255, 255, 255, 0.1)',
  /** 侧边栏菜单项选中背景（白色半透明） */
  siderItemSelectedBg: 'rgba(255, 255, 255, 0.18)',
  /** 侧边栏菜单项选中文字颜色（纯白） */
  siderItemSelectedText: '#ffffff',
  /** 侧边栏子菜单背景（半透明，配合毛玻璃） */
  siderSubMenuBg: 'rgba(255, 255, 255, 0.06)',

  // ══════════════════════════════════════════════════════════════════
  // ── 布局语义 Token（Layout 组件唯一配置源）──────────────────────
  // ══════════════════════════════════════════════════════════════════
  // 业务代码禁止直接使用 spacingXX 作为布局间距。
  // 通过 Layout 组件消费以下 token，改值 = 全站生效。

  /** 页面容器内边距（§4.3 dashboard 风 8px，紧凑数据密集模式） */
  layoutPagePadding: 8,
  /** 页面容器圆角：ShellContentFrame 页面级底板微圆角 */
  layoutPageBorderRadius: 4,
  /** 内容区块间垂直间距（section 与 section 之间，紧凑数据密集模式） */
  layoutSectionGap: 24,
  /** 卡片/面板内边距（紧凑数据密集模式） */
  layoutCardPadding: 12,
  /** 表单字段间垂直间距（紧凑数据密集模式） */
  layoutFormFieldGap: 8,
  /** 行内元素间距（按钮组、标签组、图标+文字） */
  layoutInlineGap: 12,
  /** 堆叠列表项间距（列表条目间） */
  layoutStackGap: 8,

  // ══════════════════════════════════════════════════════════════════
  // ── 抽屉标准宽度（Drawer Width Scale — 全站统一 +30% 基准）──────
  // ══════════════════════════════════════════════════════════════════

  /** 抽屉 — 紧凑型（选配面板、属性拾取器） */
  drawerWidthCompact: 500,
  /** 抽屉 — 标准型（表单创建/编辑，基准 520×1.3≈680） */
  drawerWidthStandard: 680,
  /** 抽屉 — 宽幅型（详情面板、记录查看） */
  drawerWidthWide: 730,
  /** 抽屉 — 超宽型（价格历史、协议详情、标印管理） */
  drawerWidthExtra: 940,
  /** 抽屉 — 特宽型（权限配置、复杂编辑器） */
  drawerWidthFull: 1250,

  // ══════════════════════════════════════════════════════════════════
  // ── 兼容别名（已标记为弃用，渐进迁移期间保持旧代码不报错）──────────
  // ══════════════════════════════════════════════════════════════════

  /** @deprecated use `interactive` */ colorPrimary: '#0078d4',
  /** @deprecated use `linkPrimary` */ colorLink: '#0078d4',
  /** @deprecated use `textOnColor` */ colorLinkDark: '#ffffff',
  /** @deprecated use `layer01` */ colorBgLight: '#f0f2f5',
  /** @deprecated use `gray90` */ colorBgDark: '#262626',
  /** @deprecated use `background` */ colorBgContainer: '#ffffff',
  /** @deprecated use `bgSubtle` */ colorBgSubtle: '#fafbfd',
  /** @deprecated use `backgroundHover` */ colorBgHover: 'rgba(0,120,212,0.05)',
  /** @deprecated use `overlayBg` */ colorOverlayBg: 'rgba(22, 22, 22, 0.5)',
  /** @deprecated use `textPrimary` */ colorTextPrimary: '#161616',
  /** @deprecated use `textSecondary` */ colorTextSecondary: '#525252',
  /** @deprecated use `textHelper` */ colorTextTertiary: '#6f6f6f',
  /** @deprecated use `textPlaceholder` */ colorTextQuaternary: '#a8a8a8',
  /** @deprecated use `textHelper` */ colorTextQuinary: '#6f6f6f',
  /** @deprecated use `textOnColor` */ colorTextWhite: '#ffffff',
  /** @deprecated use `borderDefault` */ colorBorder: '#e6eaf0',
  /** @deprecated use `borderDefault` */ colorBorderSecondary: '#e6eaf0',
  /** @deprecated use `borderSubtle` */ colorBorderLight: '#eef1f6',
  /** @deprecated use `borderStrongest` */ colorBorderDefault: '#8d8d8d',
  /** @deprecated use `borderSubtle` */ colorBorderSubtle: '#eef1f6',
  /** @deprecated use `textHelper` */ colorTextAppleSecondary: '#6f6f6f',
  /** @deprecated use `textPlaceholder` */ colorTextAppleTertiary: '#a8a8a8',
  /** @deprecated use `textHelper` */ colorTextAppleMuted: '#6f6f6f',
  /** @deprecated use `supportSuccess` */ colorSuccess: '#198038',
  /** @deprecated use `supportWarning` */ colorWarning: '#f1c21b',
  /** @deprecated use `supportError` */ colorError: '#da1e28',
  /** @deprecated */ colorPurple: '#8a3ffc',
  /** @deprecated use `supportSuccessBg` */ colorSuccessBg: '#e8f6ec',
  /** @deprecated use `supportWarningBg` */ colorWarningBg: '#fdf6dd',
  /** @deprecated use `supportErrorBg` */ colorErrorBg: '#ffeceb',
  /** @deprecated use `supportErrorBorder` */ colorErrorBorder: 'rgba(218,30,40,0.30)',
  /** @deprecated use `supportInfoBg` */ colorInfoBg: '#ebf2ff',
  /** @deprecated use `borderDefault` */ colorGridBorder: '#e6eaf0',
  /** @deprecated use `borderSubtle` */ colorGridRowBorder: '#eef1f6',
  /** @deprecated */ colorGridColBorder: 'transparent',
  /** @deprecated use `bgSubtle` */ colorGridHeaderBg: '#fafbfd',
  /** @deprecated use `textPrimary` */ colorGridHeaderText: '#161616',
  /** @deprecated */ colorGridOddRowBg: 'transparent',
  /** @deprecated use `gridFontSize` */ fontSizeGrid: 14,
  /** @deprecated use `gray90` */ colorSurfaceDark1: '#262626',
  /** @deprecated use `gray90` */ colorSurfaceDark2: '#262626',
  /** @deprecated use `rowHover` */ colorRowHover: 'rgba(0, 120, 212, 0.05)',
  /** @deprecated use `rowSelected` */ colorRowSelected: 'rgba(0, 120, 212, 0.06)',
  /** @deprecated use `highlight` */ colorPrimarySubtle: '#bdd9ff',
  /** @deprecated use `fontFamily` */ fontFamilyDisplay: '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  /** @deprecated use `fontSizeBody` */ fontSizeBase: 14,
  /** @deprecated use `fontSizeBodyLg` */ fontSizeLg: 16,
  /** @deprecated use `fontSizeCaption` */ fontSizeSm: 12,
  /** @deprecated use `fontSizeHeading03` */ fontSizeXl: 20,
  /** @deprecated use `fontSizeCaption` */ fontSizeXs: 12,
  /** @deprecated use `fontSizeCaption` */ fontSizeMd: 12,
  /** @deprecated use `fontSizeHeading07` */ fontSizeHeading1: 54,
  /** @deprecated use `fontSizeHeading05` */ fontSizeHeading2: 32,
  /** @deprecated use `fontSizeHeading03` */ fontSizeHeading3: 20,
  /** @deprecated use `fontSizeHeading02` */ fontSizeHeading4: 16,
  /** @deprecated use `fontSizeCaption` */ fontSizeHeading5: 14,
  /** @deprecated use `fontSizeCaption` */ fontSizeHeading6: 12,
  /** @deprecated use `borderRadius` */ radiusXs: 4,
  /** @deprecated use `borderRadius` */ radiusMicro: 4,
  /** @deprecated use `borderRadius` */ radiusSm: 4,
  /** @deprecated use `borderRadius` */ radiusStandard: 4,
  /** @deprecated use `borderRadius` */ radiusComfortable: 4,
  /** @deprecated use `borderRadiusLg` */ radiusLarge: 6,
  /** @deprecated use `borderRadiusLg` */ radiusXl: 6,
  /** @deprecated use `borderRadiusPill` */ radiusPill: 9999,
  /** @deprecated use `spacing02` */ spacingXs: 4,
  /** @deprecated use `spacing03` */ spacingMicro: 8,
  /** @deprecated use `spacing03` */ spacingSm: 8,
  /** @deprecated use `spacing04` — was 10px, snapped to Carbon spacing04(12) */ spacingLegacy10: 12,
  /** @deprecated use `spacing04` */ spacing12: 12,
  /** @deprecated use `spacing05` — was 14px, snapped to Carbon spacing05(16) */ spacingLegacy14: 16,
  /** @deprecated use `spacing05` */ spacingMd: 16,
  /** @deprecated use `spacing06` — was 20px, snapped to Carbon spacing06(24) */ spacingLegacy20: 24,
  /** @deprecated use `spacing06` */ spacingLg: 24,
  /** @deprecated use `spacing07` */ spacingXl: 32,
  /** @deprecated use `heightSm` */ controlHeight: 32,
  /** @deprecated use `heightLg` */ controlHeightLg: 48,
  /** @deprecated use `heightSm` */ controlHeightSm: 32,
  /** @deprecated use `gridRowHeight` */ rowHeightGrid: 40,
  /** @deprecated use `gridHeaderHeight` */ headerHeightGrid: 40,
  /** @deprecated use `spacing02` */ gridSpacing: 4,
  /** @deprecated use `shadow01` */ boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04), 0 1px 3px rgba(0, 0, 0, 0.06)',
  /** @deprecated use `shadow02` */ boxShadowSecondary: '0 2px 4px rgba(0, 0, 0, 0.04), 0 4px 8px rgba(0, 0, 0, 0.06)',
} as const;

export type DesignTokens = typeof designTokens;

/**
 * Merge remote themeParams (partial overrides) into default designTokens.
 * Only keys that exist in the default tokens are applied.
 */
export function mergeDesignTokens(
  overrides?: Partial<Record<string, unknown>> | null,
): DesignTokens {
  if (!overrides || typeof overrides !== 'object') return designTokens;
  const merged = { ...designTokens } as Record<string, unknown>;
  for (const key of Object.keys(overrides)) {
    if (key in designTokens && overrides[key] !== undefined && overrides[key] !== null) {
      merged[key] = overrides[key];
    }
  }
  return merged as DesignTokens;
}

/**
 * Generate CSS custom properties string from design tokens.
 * Pure function — returns a `:root { ... }` CSS block without DOM dependency.
 */
export function generateCssVariables(dt: DesignTokens): string {
  const lines: string[] = [];

  const prop = (name: string, value: string | number) => {
    lines.push(`  ${name}: ${value};`);
  };

  lines.push(':root {');

  // ── Brand Scale ──
  prop('--brand-10', dt.brand10);
  prop('--brand-20', dt.brand20);
  prop('--brand-30', dt.brand30);
  prop('--brand-40', dt.brand40);
  prop('--brand-50', dt.brand50);
  prop('--brand-60', dt.brand60);
  prop('--brand-70', dt.brand70);
  prop('--brand-80', dt.brand80);
  prop('--brand-90', dt.brand90);
  prop('--brand-100', dt.brand100);

  // ── Color Scales ──
  prop('--gray-10', dt.gray10);
  prop('--gray-20', dt.gray20);
  prop('--gray-30', dt.gray30);
  prop('--gray-40', dt.gray40);
  prop('--gray-50', dt.gray50);
  prop('--gray-60', dt.gray60);
  prop('--gray-70', dt.gray70);
  prop('--gray-80', dt.gray80);
  prop('--gray-90', dt.gray90);
  prop('--gray-100', dt.gray100);
  prop('--blue-10', dt.blue10);
  prop('--blue-20', dt.blue20);
  prop('--blue-30', dt.blue30);
  prop('--blue-40', dt.blue40);
  prop('--blue-50', dt.blue50);
  prop('--blue-60', dt.blue60);
  prop('--blue-70', dt.blue70);
  prop('--blue-80', dt.blue80);
  prop('--blue-90', dt.blue90);
  prop('--blue-100', dt.blue100);

  // ── Semantic Colors ──
  prop('--background', dt.background);
  prop('--background-hover', dt.backgroundHover);
  prop('--layer-01', dt.layer01);
  prop('--layer-02', dt.layer02);
  prop('--layer-hover-01', dt.layerHover01);
  prop('--layer-selected-01', dt.layerSelected01);
  prop('--overlay-bg', dt.overlayBg);
  prop('--text-primary', dt.textPrimary);
  prop('--text-secondary', dt.textSecondary);
  prop('--text-placeholder', dt.textPlaceholder);
  prop('--text-helper', dt.textHelper);
  prop('--text-on-color', dt.textOnColor);
  prop('--text-disabled', dt.textDisabled);
  prop('--link-primary', dt.linkPrimary);
  prop('--link-primary-hover', dt.linkPrimaryHover);
  prop('--icon-primary', dt.iconPrimary);
  prop('--icon-secondary', dt.iconSecondary);
  prop('--icon-interactive', dt.iconInteractive);
  prop('--border-subtle', dt.borderSubtle);
  prop('--border-strong', dt.borderStrong);
  prop('--border-interactive', dt.borderInteractive);
  prop('--border-disabled', dt.borderDisabled);
  prop('--interactive', dt.interactive);
  prop('--interactive-hover', dt.interactiveHover);
  prop('--interactive-active', dt.interactiveActive);
  prop('--focus', dt.focus);
  prop('--field-01', dt.field01);
  prop('--field-02', dt.field02);
  prop('--field-border', dt.fieldBorder);
  prop('--highlight', dt.highlight);
  prop('--row-hover', dt.rowHover);
  prop('--row-selected', dt.rowSelected);
  prop('--support-error', dt.supportError);
  prop('--support-success', dt.supportSuccess);
  prop('--support-warning', dt.supportWarning);
  prop('--support-info', dt.supportInfo);
  prop('--support-error-bg', dt.supportErrorBg);
  prop('--support-success-bg', dt.supportSuccessBg);
  prop('--support-warning-bg', dt.supportWarningBg);
  prop('--support-info-bg', dt.supportInfoBg);

  // ── Surface (§2.4) ──
  prop('--bg-page', dt.bgPage);
  prop('--bg-container', dt.bgContainer);
  prop('--bg-elevated', dt.bgElevated);
  prop('--bg-subtle', dt.bgSubtle);
  prop('--bg-hover', dt.bgHover);
  prop('--bg-selected', dt.bgSelected);

  // ── Brand Alpha Variants（brand-60 派生，单一来源）──
  prop('--brand-selected-dark', dt.brandSelectedDark);
  prop('--brand-selected-dark-hover', dt.brandSelectedDarkHover);
  prop('--brand-shadow-light', dt.brandShadowLight);
  prop('--brand-shadow-medium', dt.brandShadowMedium);

  // ── Border (§2.5) ──
  prop('--border-default', dt.borderDefault);
  prop('--border-strongest', dt.borderStrongest);

  // ── Shadow (§5.2) ──
  prop('--shadow-overlay', dt.shadowOverlay);

  // ── Typography ──
  prop('--font-family', dt.fontFamily);
  prop('--font-family-mono', dt.fontFamilyMono);
  prop('--font-size-caption', `${dt.fontSizeCaption}px`);
  prop('--font-size-label', `${dt.fontSizeLabel}px`);
  prop('--font-size-helper-text', `${dt.fontSizeHelperText}px`);
  prop('--font-size-body', `${dt.fontSizeBody}px`);
  prop('--font-size-body-lg', `${dt.fontSizeBodyLg}px`);
  prop('--font-size-heading-01', `${dt.fontSizeHeading01}px`);
  prop('--font-size-heading-02', `${dt.fontSizeHeading02}px`);
  prop('--font-size-heading-03', `${dt.fontSizeHeading03}px`);
  prop('--font-size-heading-04', `${dt.fontSizeHeading04}px`);
  prop('--font-size-heading-05', `${dt.fontSizeHeading05}px`);
  prop('--font-size-heading-06', `${dt.fontSizeHeading06}px`);
  prop('--font-size-heading-07', `${dt.fontSizeHeading07}px`);
  prop('--line-height-caption', `${dt.lineHeightCaption}px`);
  prop('--line-height-label', `${dt.lineHeightLabel}px`);
  prop('--line-height-body', `${dt.lineHeightBody}px`);
  prop('--line-height-body-compact', `${dt.lineHeightBodyCompact}px`);
  prop('--line-height-body-lg', `${dt.lineHeightBodyLg}px`);
  prop('--line-height-heading-01', `${dt.lineHeightHeading01}px`);
  prop('--line-height-heading-02', `${dt.lineHeightHeading02}px`);
  prop('--line-height-heading-03', `${dt.lineHeightHeading03}px`);
  prop('--line-height-heading-04', `${dt.lineHeightHeading04}px`);
  prop('--line-height-heading-05', `${dt.lineHeightHeading05}px`);
  prop('--line-height-heading-06', `${dt.lineHeightHeading06}px`);
  prop('--line-height-heading-07', `${dt.lineHeightHeading07}px`);
  prop('--font-weight-regular', dt.fontWeightRegular);
  prop('--font-weight-medium', dt.fontWeightMedium);
  prop('--font-weight-semibold', dt.fontWeightSemibold);
  prop('--letter-spacing-caption', dt.letterSpacingCaption);
  prop('--letter-spacing-body', dt.letterSpacingBody);
  prop('--letter-spacing-heading', dt.letterSpacingHeading);

  // ── Spacing ──
  prop('--spacing-01', `${dt.spacing01}px`);
  prop('--spacing-025', `${dt.spacing025}px`);
  prop('--spacing-02', `${dt.spacing02}px`);
  prop('--spacing-03', `${dt.spacing03}px`);
  prop('--spacing-04', `${dt.spacing04}px`);
  prop('--spacing-05', `${dt.spacing05}px`);
  prop('--spacing-06', `${dt.spacing06}px`);
  prop('--spacing-07', `${dt.spacing07}px`);
  prop('--spacing-08', `${dt.spacing08}px`);
  prop('--spacing-09', `${dt.spacing09}px`);
  prop('--spacing-10', `${dt.spacing10}px`);

  // ── Controls ──
  prop('--height-sm', `${dt.heightSm}px`);
  prop('--height-md', `${dt.heightMd}px`);
  prop('--height-lg', `${dt.heightLg}px`);
  prop('--border-radius', `${dt.borderRadius}px`);
  prop('--radius-md', `${dt.radiusMd}px`);
  prop('--radius-lg', `${dt.radiusLg}px`);
  prop('--radius-xxs', `${dt.radiusXxs}px`);
  prop('--radius-md-lg', `${dt.radiusMdLg}px`);

  // ── Grid ──
  prop('--grid-row-height', `${dt.gridRowHeight}px`);
  prop('--grid-header-height', `${dt.gridHeaderHeight}px`);
  prop('--grid-condensed-row-height', `${dt.gridCondensedRowHeight}px`);
  prop('--grid-font-size', `${dt.gridFontSize}px`);

  // ── Shadows ──
  prop('--shadow-01', dt.shadow01);
  prop('--shadow-02', dt.shadow02);
  prop('--shadow-float', dt.shadowFloat);
  prop('--shadow-card', dt.shadowCard);
  prop('--shadow-none', dt.shadowNone);
  prop('--shadow-overflow', dt.shadowOverflow);

  // ── Motion ──
  prop('--duration-fast-01', dt.durationFast01);
  prop('--duration-fast-02', dt.durationFast02);
  prop('--duration-moderate-01', dt.durationModerate01);
  prop('--duration-moderate-02', dt.durationModerate02);
  prop('--duration-slow-01', dt.durationSlow01);
  prop('--duration-slow-02', dt.durationSlow02);
  prop('--easing-standard', dt.easingStandard);
  prop('--easing-entrance', dt.easingEntrance);
  prop('--easing-exit', dt.easingExit);

  // ── Z-Index ──
  prop('--z-dropdown', dt.zIndexDropdown);
  prop('--z-sticky', dt.zIndexSticky);
  prop('--z-fixed', dt.zIndexFixed);
  prop('--z-modal-backdrop', dt.zIndexModalBackdrop);
  prop('--z-modal', dt.zIndexModal);
  prop('--z-popover', dt.zIndexPopover);
  prop('--z-tooltip', dt.zIndexTooltip);
  prop('--z-toast', dt.zIndexToast);

  // ── Layout ──
  prop('--sidebar-width', `${dt.sidebarWidth}px`);
  prop('--sidebar-collapsed-width', `${dt.sidebarCollapsedWidth}px`);
  prop('--panel-sidebar-width', `${dt.panelSidebarWidth}px`);
  prop('--panel-bg', dt.panelBg);
  prop('--header-height', `${dt.headerHeight}px`);
  prop('--header-bg', dt.headerBg);
  prop('--header-text', dt.headerText);
  prop('--header-muted-text', dt.headerMutedText);
  prop('--header-action-bg', dt.headerActionBg);
  prop('--header-action-hover-bg', dt.headerActionHoverBg);
  prop('--header-user-hover-bg', dt.headerUserHoverBg);
  prop('--header-logo-max-height', `${dt.headerLogoMaxHeight}px`);
  prop('--header-collapsed-logo-size', `${dt.headerCollapsedLogoSize}px`);
  prop('--header-action-size', `${dt.headerActionSize}px`);
  prop('--page-tabs-min-height', `${dt.pageTabsMinHeight}px`);
  prop('--page-tabs-border-color', dt.pageTabsBorderColor);

  // ── Sider Dark Theme ──
  prop('--sider-bg', dt.siderBg);
  prop('--sider-text', dt.siderText);
  prop('--sider-item-hover-bg', dt.siderItemHoverBg);
  prop('--sider-item-selected-bg', dt.siderItemSelectedBg);
  prop('--sider-item-selected-text', dt.siderItemSelectedText);
  prop('--sider-sub-menu-bg', dt.siderSubMenuBg);

  // ── Layout Semantic (consumed by Layout components) ──
  prop('--layout-page-padding', `${dt.layoutPagePadding}px`);
  prop('--layout-page-border-radius', `${dt.layoutPageBorderRadius}px`);
  prop('--layout-section-gap', `${dt.layoutSectionGap}px`);
  prop('--layout-card-padding', `${dt.layoutCardPadding}px`);
  prop('--layout-card-padding-block', `${dt.spacing04}px`);
  prop('--layout-card-padding-inline', `${dt.spacing04}px`);
  prop('--layout-form-field-gap', `${dt.layoutFormFieldGap}px`);
  prop('--layout-inline-gap', `${dt.layoutInlineGap}px`);
  prop('--layout-stack-gap', `${dt.layoutStackGap}px`);

  // ── Drawer Width Scale ──
  prop('--drawer-width-compact', `${dt.drawerWidthCompact}px`);
  prop('--drawer-width-standard', `${dt.drawerWidthStandard}px`);
  prop('--drawer-width-wide', `${dt.drawerWidthWide}px`);
  prop('--drawer-width-extra', `${dt.drawerWidthExtra}px`);
  prop('--drawer-width-full', `${dt.drawerWidthFull}px`);

  // ══ Legacy compat CSS vars (for existing components not yet migrated) ══
  prop('--color-primary', dt.colorPrimary);
  prop('--color-link', dt.colorLink);
  prop('--color-link-dark', dt.colorLinkDark);
  prop('--color-bg-light', dt.colorBgLight);
  prop('--color-bg-dark', dt.colorBgDark);
  prop('--color-bg-container', dt.colorBgContainer);
  prop('--color-bg-subtle', dt.colorBgSubtle);
  prop('--color-bg-hover', dt.colorBgHover);
  prop('--color-overlay-bg', dt.colorOverlayBg);
  prop('--color-text-primary', dt.colorTextPrimary);
  prop('--color-text-secondary', dt.colorTextSecondary);
  prop('--color-text-tertiary', dt.colorTextTertiary);
  prop('--color-text-quaternary', dt.colorTextQuaternary);
  prop('--color-text-quinary', dt.colorTextQuinary);
  prop('--color-text-white', dt.colorTextWhite);
  prop('--color-border', dt.colorBorder);
  prop('--color-border-secondary', dt.colorBorderSecondary);
  prop('--color-border-light', dt.colorBorderLight);
  prop('--color-border-default', dt.colorBorderDefault);
  prop('--color-border-subtle', dt.colorBorderSubtle);
  prop('--color-text-apple-secondary', dt.colorTextAppleSecondary);
  prop('--color-text-apple-tertiary', dt.colorTextAppleTertiary);
  prop('--color-text-apple-muted', dt.colorTextAppleMuted);
  prop('--color-surface-dark-1', dt.colorSurfaceDark1);
  prop('--color-surface-dark-2', dt.colorSurfaceDark2);
  prop('--color-row-hover', dt.colorRowHover);
  prop('--color-row-selected', dt.colorRowSelected);
  prop('--color-primary-subtle', dt.colorPrimarySubtle);
  prop('--color-success', dt.colorSuccess);
  prop('--color-warning', dt.colorWarning);
  prop('--color-error', dt.colorError);
  prop('--color-success-bg', dt.colorSuccessBg);
  prop('--color-warning-bg', dt.colorWarningBg);
  prop('--color-error-bg', dt.colorErrorBg);
  prop('--color-error-border', dt.colorErrorBorder);
  prop('--color-info-bg', dt.colorInfoBg);
  prop('--color-grid-border', dt.colorGridBorder);
  prop('--color-grid-row-border', dt.colorGridRowBorder);
  prop('--color-grid-col-border', dt.colorGridColBorder);
  prop('--color-grid-header-bg', dt.colorGridHeaderBg);
  prop('--color-grid-header-text', dt.colorGridHeaderText);
  prop('--color-grid-odd-row-bg', dt.colorGridOddRowBg);
  prop('--font-body', dt.fontFamily);
  prop('--font-display', dt.fontFamilyDisplay);
  prop('--font-mono', dt.fontFamilyMono);
  prop('--font-size-base', `${dt.fontSizeBase}px`);
  prop('--font-size-lg', `${dt.fontSizeLg}px`);
  prop('--font-size-sm', `${dt.fontSizeSm}px`);
  prop('--font-size-xl', `${dt.fontSizeXl}px`);
  prop('--font-size-xs', `${dt.fontSizeXs}px`);
  prop('--font-size-grid', `${dt.fontSizeGrid}px`);
  prop('--font-size-md', `${dt.fontSizeMd}px`);
  prop('--radius-xs', `${dt.radiusXs}px`);
  prop('--radius-micro', `${dt.radiusMicro}px`);
  prop('--radius-sm', `${dt.radiusSm}px`);
  prop('--radius-standard', `${dt.radiusStandard}px`);
  prop('--radius-comfortable', `${dt.radiusComfortable}px`);
  prop('--radius-large', `${dt.radiusLarge}px`);
  prop('--radius-xl', `${dt.radiusXl}px`);
  prop('--radius-pill', `${dt.radiusPill}px`);
  prop('--spacing-xs', `${dt.spacingXs}px`);
  prop('--spacing-micro', `${dt.spacingMicro}px`);
  prop('--spacing-sm', `${dt.spacingSm}px`);
  prop('--spacing-12', `${dt.spacing12}px`);
  prop('--spacing-md', `${dt.spacingMd}px`);
  prop('--spacing-lg', `${dt.spacingLg}px`);
  prop('--spacing-xl', `${dt.spacingXl}px`);
  prop('--control-height', `${dt.controlHeight}px`);
  prop('--control-height-lg', `${dt.controlHeightLg}px`);
  prop('--control-height-sm', `${dt.controlHeightSm}px`);
  prop('--row-height-grid', `${dt.rowHeightGrid}px`);
  prop('--header-height-grid', `${dt.headerHeightGrid}px`);
  prop('--box-shadow', dt.boxShadow);
  prop('--box-shadow-secondary', dt.boxShadowSecondary);

  lines.push('}');
  return lines.join('\n');
}

/**
 * Sync key design tokens to CSS custom properties on :root.
 */
export function syncCssVariables(dt: DesignTokens): void {
  if (typeof document === 'undefined') return;
  const css = generateCssVariables(dt);
  const inner = css.replace(/^:root\s*\{\s*/, '').replace(/\s*\}$/, '');
  const root = document.documentElement;
  root.style.cssText += inner;
}
