/**
 * 容器卡片样式预设
 *
 * 全站唯一容器卡片组件为 PaneCard。
 * 本文件仅为 PaneCard 提供标准化的 bodyStyle 预设常量，
 * 消除各页面重复内联的样式对象。
 *
 * 注意：容器卡片视觉（边框/阴影/圆角/背景）已通过全局 CSS 统一，
 * 本文件仅保留布局相关的 padding/flex 预设常量，供 PaneCard styles.body 使用。
 * 业务页面不得直接消费本文件替代 PaneCard。
 *
 * 间距值对齐 designTokens（Carbon spacing scale）：
 *   spacing04 = 12px | spacing05 = 16px | spacing06 = 24px
 *
 * @example
 * ```tsx
 * import { PaneCard } from '@pane/web-core';
 * <PaneCard preset="PANEL">...</PaneCard>
 * ```
 */

import { designTokens } from './design-tokens';

const dt = designTokens;

/** 预设键名 */
export type CardPresetKey = 'PANEL' | 'SIDEBAR' | 'CENTER' | 'COMPACT' | 'FLUSH';

export const PANE_CARD_BODY = {
  /**
   * 面板容器：flex 纵向自撑，标准内边距（12px 24px）
   * 适用：AG Grid 外层、筛选栏 + 表格区等主内容面板
   */
  PANEL: {
    padding: `${dt.spacing04}px ${dt.spacing06}px`,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: `${dt.spacing06}px`,
    flex: 1,
    minHeight: 0,
  },

  /**
   * 侧边栏容器：flex 纵向自撑，无内边距（子组件自行控制间距）
   * 适用：左侧树面板、导航栏等需要子组件自控间距的面板
   */
  SIDEBAR: {
    padding: 0,
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
    minHeight: 0,
  },

  /**
   * 居中占位：flex 居中
   * 适用：无选中态时的空状态提示（如"请从左侧选择分类"）
   */
  CENTER: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /**
   * 紧凑内边距（12px 16px）
   * 适用：Drawer / Modal 内的子卡片、详情信息块
   * 梯度：PANEL(12/24) → COMPACT(12/16) → FLUSH(0)
   */
  COMPACT: {
    padding: `${dt.spacing04}px ${dt.spacing05}px`,
  },

  /**
   * 无内边距
   * 适用：需要子组件完全自控间距的场景（如嵌入表格）
   */
  FLUSH: {
    padding: 0,
  },
} as const;
