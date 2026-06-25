/**
 * 公式验证器 — 实时校验 Token 数组的语法正确性
 */
import type { FormulaToken } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateTokens(tokens: FormulaToken[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (tokens.length === 0) {
    return { valid: true, errors: [], warnings: [] };
  }

  // 1. 括号匹配
  let depth = 0;
  for (const token of tokens) {
    if (token.kind === 'paren') {
      if (token.value === '(') depth++;
      else depth--;
      if (depth < 0) {
        errors.push('多余的右括号 ")"');
        break;
      }
    }
  }
  if (depth > 0) {
    errors.push(`缺少 ${depth} 个右括号 ")"`);
  }

  // 2. 连续运算符检测
  for (let i = 1; i < tokens.length; i++) {
    const prev = tokens[i - 1];
    const curr = tokens[i];
    if (prev!.kind === 'operator' && curr!.kind === 'operator') {
      errors.push('存在连续运算符');
      break;
    }
  }

  // 3. 末尾不能是运算符
  const last = tokens[tokens.length - 1];
  if (last!.kind === 'operator') {
    errors.push('公式不能以运算符结尾');
  }

  // 4. 开头不能是非一元运算符（允许 - 作为一元负号）
  const first = tokens[0];
  if (first!.kind === 'operator' && first!.value !== '-') {
    errors.push('公式不能以运算符开头');
  }

  // 5. 除数为零警告
  for (let i = 1; i < tokens.length; i++) {
    const prev = tokens[i - 1];
    const curr = tokens[i];
    if (prev!.kind === 'operator' && prev!.value === '/' && curr!.kind === 'number' && curr!.value === 0) {
      warnings.push('除数为零');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
