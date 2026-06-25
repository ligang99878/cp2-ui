/**
 * 值解析工具（规则引擎 & 规则编译器共用）
 *
 * 统一 parseValue / parseNumericValue / parseArrayValue 实现，
 * 消除 rule-engine.ts 与 rule-compiler.ts 之间的细微行为差异。
 */

/** 解析单值：尝试 number / boolean / string */
export function parseValue(value: string | null): unknown {
  if (value == null) return null;

  // boolean
  if (value === 'true') return true;
  if (value === 'false') return false;

  // number
  const num = Number(value);
  if (!isNaN(num) && value.trim() !== '') return num;

  return value;
}

/** 解析数值 */
export function parseNumericValue(value: string | null): number {
  if (value == null) return 0;
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

/** 解析数组值（逗号分隔或 JSON 数组） */
export function parseArrayValue(value: string | null): unknown[] {
  if (value == null) return [];

  // 尝试 JSON 解析
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // 非 JSON，按逗号分隔处理
  }

  return value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((s) => parseValue(s));
}
