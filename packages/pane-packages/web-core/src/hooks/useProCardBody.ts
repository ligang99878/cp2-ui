/**
 * useProCardBody — 获取 ProCard 预设的 bodyStyle
 *
 * ProCard 视觉（边框/阴影/圆角/背景）已通过全局 CSS 移除，
 * 此 hook 直接返回对应预设的布局样式常量。
 *
 * @example
 * ```tsx
 * const bodyStyle = useProCardBody('PANEL');
 * <ProCard bodyStyle={bodyStyle}>...</ProCard>
 * ```
 */

import { PANE_CARD_BODY, type CardPresetKey } from '../styles/pro-card-presets';

/**
 * 获取指定预设的 bodyStyle
 */
export function useProCardBody(presetKey: CardPresetKey): React.CSSProperties {
  return PANE_CARD_BODY[presetKey] as React.CSSProperties;
}
