/**
 * 类型断言工具函数
 *
 * 提供安全的类型转换，用于 UI 组件中 unknown → 目标类型的场景。
 */

/** 将 unknown 值安全转为 string，undefined / null 返回空字符串 */
export function asString(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  return String(value);
}
