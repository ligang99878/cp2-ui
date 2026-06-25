/**
 * 条件可见性规则 — 共享常量与工具函数
 */
import { formulaToDisplay } from '@pane/shared';

// ---------------------------------------------------------------------------
// 运算符定义
// ---------------------------------------------------------------------------

export const VISIBILITY_OPERATORS = [
  { value: 'eq', symbol: '=', label: '= 等于', chinese: '等于' },
  { value: 'neq', symbol: '!=', label: '!= 不等于', chinese: '不等于' },
  { value: 'gt', symbol: '>', label: '> 大于', chinese: '大于' },
  { value: 'gte', symbol: '>=', label: '>= 大于等于', chinese: '大于等于' },
  { value: 'lt', symbol: '<', label: '< 小于', chinese: '小于' },
  { value: 'lte', symbol: '<=', label: '<= 小于等于', chinese: '小于等于' },
  { value: 'in', symbol: 'in', label: 'in 包含', chinese: '包含' },
] as const;

/** 运算符编码 → 中文标签 */
export const OPERATOR_LABEL_MAP: Record<string, string> = Object.fromEntries(
  VISIBILITY_OPERATORS.map((o) => [o.value, o.chinese]),
);

/** 运算符编码 → 符号 */
export const OPERATOR_SYMBOL_MAP: Record<string, string> = Object.fromEntries(
  VISIBILITY_OPERATORS.map((o) => [o.value, o.symbol]),
);

// ---------------------------------------------------------------------------
// 模式检测
// ---------------------------------------------------------------------------

/** 单变量引用正则：恰好 ${code}，无其他内容 */
const SINGLE_VAR_PATTERN = /^\$\{[^}]+\}$/;

/**
 * 判断表达式是单属性引用（属性模式）还是复合表达式（表达式模式）。
 * - `${glass_type}` → 'attribute'
 * - `${width_mm} * ${height_mm}` → 'expression'
 * - 空值 → 'attribute'（默认模式）
 */
export function parseExpressionMode(expr?: string): 'attribute' | 'expression' {
  if (!expr || expr.trim().length === 0) return 'attribute';
  return SINGLE_VAR_PATTERN.test(expr.trim()) ? 'attribute' : 'expression';
}

/**
 * 从单变量表达式 `${code}` 中提取 code。
 * 非单变量返回 undefined。
 */
export function extractSingleCode(expr?: string): string | undefined {
  if (!expr) return undefined;
  const m = expr.trim().match(/^\$\{([^}]+)\}$/);
  return m ? m[1] : undefined;
}

// ---------------------------------------------------------------------------
// 自然语言预览
// ---------------------------------------------------------------------------

/**
 * 生成条件可见性规则的自然语言预览文本。
 *
 * @example
 * buildVisibilityPreview('${width_mm} * ${height_mm}', 'gt', '1000000', { width_mm: '宽度(mm)', height_mm: '高度(mm)' })
 * // => '当 宽度(mm) × 高度(mm) 大于 1000000 时可见'
 */
export function buildVisibilityPreview(
  expression: string,
  operator: string,
  value: string,
  codeNameMap: Record<string, string>,
): string {
  if (!expression && !operator && !value) return '';
  const displayExpr = expression ? formulaToDisplay(expression, codeNameMap) : '?';
  const opLabel = OPERATOR_LABEL_MAP[operator] ?? operator ?? '?';
  const displayValue = value || '?';
  return `当 ${displayExpr} ${opLabel} ${displayValue} 时可见`;
}
