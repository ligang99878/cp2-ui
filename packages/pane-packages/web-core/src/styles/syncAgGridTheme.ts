/**
 * AG Grid 主题桥接（Theme Bridge）：将 antd Design Token 最小同步注入 --ag-* CSS 变量。
 *
 * 仅同步 2 项：accentColor（品牌色）、fontFamily（字体族），
 * 其余参数全部回退到 AG Grid 原生主题默认值。
 *
 * 注：此桥接为辅助手段，主路径已通过 buildAgGridTheme() → withParams() 设置。
 */
import type { GlobalToken } from 'antd';

/**
 * 将 antd GlobalToken（全局设计令牌）最小映射为 AG Grid CSS 变量并注入 :root。
 * 仅同步品牌色与字体族，保留原生主题的完整视觉语言。
 */
export function syncAgGridTheme(token: GlobalToken): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const set = (name: string, value: string) => root.style.setProperty(name, value);

  // 主色（accent color）— 与全站品牌色保持一致
  set('--ag-accent-color', token.colorPrimary);

  // 字体（font）— 与全站字体族保持一致
  set('--ag-font-family', token.fontFamily);
}
