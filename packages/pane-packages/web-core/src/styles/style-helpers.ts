/**
 * Style Helpers — 消除内联样式手动拼接错误
 *
 * P0: 重导出 CSSProperties，业务代码使用 `satisfies CSSProperties` 获得编译时检查
 * P1: dt.sp() / dt.border() 消除手动 px 拼接
 */
import { designTokens, type DesignTokens } from './design-tokens';
import type { CSSProperties } from 'react';

// ── Types ────────────────────────────────────────────────────────
type SpacingKey = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

type BorderColorKey = Extract<
  keyof DesignTokens,
  'borderSubtle' | 'borderStrong' | 'borderInteractive' | 'borderDisabled'
>;

// ── sp(): spacing shorthand ──────────────────────────────────────
/**
 * 生成 CSS spacing 值字符串（类似 CSS padding/margin 简写）。
 *
 * @example
 * dt.sp(5)           // "16px"
 * dt.sp(3, 5)        // "8px 16px"
 * dt.sp(3, 5, 6)     // "8px 16px 24px"
 * dt.sp(3, 5, 6, 5)  // "8px 16px 24px 16px"
 */
function sp(n: SpacingKey): string;
function sp(vertical: SpacingKey, horizontal: SpacingKey): string;
function sp(top: SpacingKey, horizontal: SpacingKey, bottom: SpacingKey): string;
function sp(top: SpacingKey, right: SpacingKey, bottom: SpacingKey, left: SpacingKey): string;
function sp(...args: SpacingKey[]): string {
  return args.map(resolve).join(' ');
}

function resolve(n: SpacingKey): string {
  if (n === 10) return `${designTokens.spacing10}px`;
  return `${designTokens[`spacing0${n}` as keyof DesignTokens]}px`;
}

/**
 * 获取 spacing 原始数值（用于需要 number 的场景，如 gap/width）。
 *
 * @example
 * dt.sp.raw(5)  // 16
 */
sp.raw = (n: SpacingKey): number => {
  if (n === 10) return designTokens.spacing10 as number;
  return designTokens[`spacing0${n}` as keyof DesignTokens] as number;
};

// ── border(): border shorthand ───────────────────────────────────
/**
 * 生成 CSS border 值字符串。
 *
 * @example
 * dt.border()                          // "1px solid #ebebeb"
 * dt.border(1, 'borderStrong')         // "1px solid #8d8d8d"
 * dt.border(2, 'borderInteractive')    // "2px solid #0f62fe"
 * dt.border(1, 'borderSubtle', 'dashed') // "1px dashed #ebebeb"
 */
function border(
  width: 1 | 2 = 1,
  color: BorderColorKey = 'borderSubtle',
  style: 'solid' | 'dashed' = 'solid',
): string {
  return `${width}px ${style} ${designTokens[color]}`;
}

// ── Export ────────────────────────────────────────────────────────
export const dt = { sp, border } as const;
export type { CSSProperties };
