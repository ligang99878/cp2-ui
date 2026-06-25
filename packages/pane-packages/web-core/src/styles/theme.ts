import { theme as antdTheme, type ThemeConfig } from 'antd';
import {
  designTokens as defaultTokens,
  type DesignTokens,
} from './design-tokens';
import type { AppearanceMode } from './appearance-presets';

/**
 * 从设计令牌构建 Ant Design 主题配置（appearance-aware：模式感知）。
 *
 * 对齐 MDM UI 规范 v1.3（#0078d4 微软蓝）。
 * ⚠️ 这是 Antd 主题的【唯一构建源】，theme.ts 默认导出和 ThemeContext 均复用此函数。
 *
 * @param dt          已经被 ThemeContext 按 appearance preset 调整过的 design tokens（设计令牌）
 * @param appearance  外观模式（appearance mode）：'light' | 'dark' | 'industrial'，默认 'light'
 *                    - 'light' / 'industrial'：使用 compactAlgorithm（紧凑算法）
 *                    - 'dark'：使用 [compactAlgorithm, darkAlgorithm]（紧凑 + 暗色算法）
 */
export function buildAntdTheme(
  dt: DesignTokens,
  appearance: AppearanceMode = 'light',
): ThemeConfig {
  const isDark = appearance === 'dark';

  return {
    algorithm: isDark
      ? [antdTheme.compactAlgorithm, antdTheme.darkAlgorithm]
      : antdTheme.compactAlgorithm,
    token: {
      // ── 颜色 (Rhine Blue Theme §2) ──
      colorPrimary: dt.interactive,
      colorLink: dt.linkPrimary,
      colorBgLayout: dt.layer01,
      colorBgContainer: dt.background,
      colorTextBase: dt.textPrimary,
      colorTextSecondary: dt.textSecondary,
      colorBorder: dt.borderDefault,
      colorBorderSecondary: dt.borderSubtle,

      // Semantic
      colorSuccess: dt.supportSuccess,
      colorWarning: dt.supportWarning,
      colorError: dt.supportError,
      colorInfo: dt.supportInfo,

      // ── 字体 (§3) ──
      fontFamily: dt.fontFamily,
      fontSize: dt.fontSizeBody,
      fontSizeSM: dt.fontSizeCaption,
      fontSizeLG: dt.fontSizeBodyLg,
      fontSizeXL: dt.fontSizeHeading03,
      fontSizeHeading1: dt.fontSizeHeading07,
      fontSizeHeading2: dt.fontSizeHeading05,
      fontSizeHeading3: dt.fontSizeHeading04,
      fontSizeHeading4: dt.fontSizeHeading03,
      fontSizeHeading5: dt.fontSizeHeading02,

      // ── 圆角 (§5.1) ──
      borderRadius: dt.borderRadius,
      borderRadiusLG: dt.borderRadiusLg,
      borderRadiusSM: dt.borderRadius,

      // ── 控件尺寸 (§8.1) ──
      controlHeight: dt.heightMd,
      controlHeightLG: dt.heightLg,
      controlHeightSM: dt.heightSm,

      // ── 阴影 (§5.2) ──
      boxShadow: dt.shadow01,
      boxShadowSecondary: dt.shadow02,

      // ── 间距 (§4) ──
      padding: dt.spacing05,
      paddingLG: dt.spacing06,
      paddingSM: dt.spacing03,
      paddingXS: dt.spacing02,
      margin: dt.spacing03,
      marginLG: dt.spacing06,
      marginSM: dt.spacing02,

      // ── 行高 ──
      lineHeight: dt.lineHeightBody / dt.fontSizeBody,
    },
    // 组件级 token 覆盖（品牌定制 — 显式锁定视觉表现，不依赖算法派生）
    components: {
      Button: {
        controlHeight: 28,
        controlHeightSM: 24,
        controlHeightLG: 31,
        paddingInline: 14,
        fontWeight: 500,
        borderRadius: 4,
        borderRadiusSM: 4,
        borderRadiusLG: 4,
        defaultShadow: '0 1px 2px rgba(0,0,0,0.05)',
        primaryShadow: '0 1px 2px rgba(0,0,0,0.05)',
        dangerShadow: '0 1px 2px rgba(0,0,0,0.05)',
        defaultBorderColor: dt.borderStrong,
      },

      Table: {
        headerBg: dt.bgPage,
        headerColor: dt.textPrimary,
        headerSplitColor: dt.borderDefault,
        headerSortActiveBg: dt.bgHover,
        headerSortHoverBg: dt.bgHover,
        headerBorderRadius: 0,
        rowHoverBg: dt.bgHover,
        rowSelectedBg: dt.bgSelected,
        rowSelectedHoverBg: dt.bgSelected,
        cellPaddingBlock: dt.spacing04,
        cellPaddingBlockMD: dt.spacing03,
        cellPaddingBlockSM: dt.spacing02,
        cellPaddingInline: dt.spacing04,
        cellPaddingInlineMD: dt.spacing04,
        cellPaddingInlineSM: dt.spacing03,
        cellFontSize: dt.fontSizeBody,
        cellFontSizeMD: dt.fontSizeBody,
        cellFontSizeSM: dt.fontSizeCaption,
        footerBg: dt.bgPage,
        borderColor: dt.borderDefault,
        fixedHeaderSortActiveBg: dt.bgHover,
        stickyScrollBarBg: 'rgba(0,0,0,0.25)',
        selectionColumnWidth: 48,
      },

      Input: {
        controlHeight: 32,
        paddingInline: 10,
        activeBorderColor: dt.interactive,
        hoverBorderColor: dt.brand40,
        activeShadow: `0 0 0 2px ${dt.brandShadowLight}`,
      },

      InputNumber: {
        controlHeight: 32,
        paddingInline: 10,
        activeBorderColor: dt.interactive,
        hoverBorderColor: dt.brand40,
        activeShadow: `0 0 0 2px ${dt.brandShadowLight}`,
      },

      Select: {
        controlHeight: 32,
        optionSelectedBg: dt.bgSelected,
        optionActiveBg: dt.bgHover,
      },

      DatePicker: {
        controlHeight: 32,
        cellHeight: 28,
      },

      Form: {
        itemMarginBottom: dt.spacing05,
        verticalLabelPadding: '0 0 4px',
        labelFontSize: dt.fontSizeBody,
        labelColor: dt.textSecondary,
      },

      Card: {
        headerHeight: 30,
        headerFontSize: dt.fontSizeHeading02,
        headerFontSizeSM: dt.fontSizeBody,
        bodyPadding: 12, // 全站统一：与 layoutCardPadding 对齐（spacing04 = 12px）
        lineWidth: 0, // ProCard 无视觉模式：去除边框线宽（原为 1px compactAlgorithm 显式值）
        borderRadiusLG: 0, // 容器卡片统一纯平面
        boxShadow: 'none', // 去除阴影
        colorBgContainer: '#ffffff', // 白底背景
      },

      Menu: {
        itemHeight: 36,
        itemMarginBlock: 2,
        itemPaddingInline: 12,
        fontSize: dt.fontSizeBody,
        // 侧边栏深色主题：选中、hover 、子菜单均适配深色底
        itemSelectedBg: dt.siderItemSelectedBg,
        itemSelectedColor: dt.siderItemSelectedText,
        itemHoverBg: dt.siderItemHoverBg,
        itemColor: dt.siderText,
        subMenuItemBg: dt.siderSubMenuBg,
        // dark 模式兼容
        darkItemBg: dt.siderBg,
        darkItemSelectedBg: dt.siderItemSelectedBg,
        darkItemHoverBg: dt.siderItemHoverBg,
        darkItemColor: dt.siderText,
        darkSubMenuItemBg: dt.siderSubMenuBg,
      },
      
      Layout: {
        // 侧边栏深色主题（深石板蓝 #1e293b）
        siderBg: dt.siderBg,
        headerBg: dt.background,
        headerHeight: 48,
        headerPadding: '0 16px',
      },

      Tabs: {
        horizontalItemPadding: '4px 16px',
        cardHeight: 36,
        cardPaddingLG: '2px 12px',   // editable-card 形态 Tab 内边距（替代原 CSS :global 覆盖）
        cardGutter: 2,       // editable-card 形态 Tab 间距
        titleFontSize: dt.fontSizeBody,
        inkBarColor: 'var(--brand-60)',  // 品牌色下划线
        itemSelectedColor: 'var(--brand-60)', // 选中标签品牌色文字
        itemHoverColor: dt.brand40,
        itemColor: 'rgba(0, 0, 0, 0.88)',
      },

      Descriptions: {
        labelBg: dt.bgPage,
        titleMarginBottom: 12,
      },

      Steps: {
        iconSize: 28,
        iconFontSize: 13,
      },

      Progress: {
        defaultColor: dt.interactive,
        remainingColor: dt.borderDefault,
      },

      Tree: {
        titleHeight: 28,
        nodeSelectedBg: dt.bgSelected,
        directoryNodeSelectedBg: dt.interactive,
        directoryNodeSelectedColor: dt.textOnColor,
      },

      Modal: {
        headerBg: dt.bgPage,
        titleFontSize: 15,
        fontSize: dt.fontSizeBody,
      },

      Message: {
        contentPadding: '8px 12px',
        fontSize: dt.fontSizeBody,
      },

      // ─── 以下为补充覆盖组件 ───

      Typography: {
        titleMarginBottom: 8,
        titleMarginTop: 16,
      },

      Drawer: {
        footerPaddingBlock: 12,
        footerPaddingInline: 16,
      },

      Switch: {
        trackHeight: 22,
        trackMinWidth: 44,
      },

      Checkbox: {
        colorPrimary: dt.interactive,
      },

      Radio: {
        colorPrimary: dt.interactive,
        buttonSolidCheckedBg: dt.interactive,
      },

      Tooltip: {
        fontSize: 13,
      },

      Tag: {
        defaultBg: dt.bgPage,
        defaultColor: dt.textSecondary,
        borderRadius: 2,
        fontSize: 11,
      },

      Statistic: {
        titleFontSize: 13,
        contentFontSize: 28,
      },

      Popover: {
        titleMinWidth: 150,
      },

      List: {
        itemPadding: '10px 0',
      },

      Collapse: {
        headerBg: dt.bgPage,
        contentPadding: '12px 16px',
        headerPadding: '10px 16px',
      },

      Alert: {
        fontSize: dt.fontSizeBody,
      },

      Upload: {
        padding: 12,
      },

      Segmented: {
        trackBg: dt.bgPage,
        itemSelectedBg: dt.bgContainer,
        itemSelectedColor: dt.interactive,
      },

      Avatar: {
        containerSize: 32,
        containerSizeSM: 24,
        containerSizeLG: 40,
      },

      Dropdown: {
        paddingBlock: 4,
      },

      Pagination: {
        itemActiveBg: dt.bgSelected,
        itemSize: 28,
        fontSize: dt.fontSizeBody,
      },

      Breadcrumb: {
        fontSize: dt.fontSizeBody,
        separatorMargin: 8,
      },

      // ─── 补充组件 token — 锁定全站一致性 ───

      Badge: {
        indicatorHeight: 16,
        indicatorHeightSM: 14,
        dotSize: 8,
        textFontSize: 11,
        textFontSizeSM: 11,
        statusSize: 6,
      },

      TreeSelect: {
        titleHeight: 28,
        nodeSelectedBg: dt.bgSelected,
        nodeHoverBg: dt.bgHover,
      },

      Timeline: {
        dotBg: 'transparent',
        tailColor: dt.borderDefault,
        itemPaddingBottom: 12,
      },

      Result: {
        titleFontSize: dt.fontSizeHeading04,
        subtitleFontSize: dt.fontSizeBody,
        iconFontSize: 48,
      },

      Spin: {
        dotSize: 12,
      },

      Notification: {
        fontSize: dt.fontSizeBody,
      },
    },
  };
}

/** 基于默认设计令牌的静态主题（用于无动态主题场景） */
const theme: ThemeConfig = buildAntdTheme(defaultTokens);
export default theme;
