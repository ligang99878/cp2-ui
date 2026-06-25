/**
 * 公式序列化器 — Token 数组 ↔ 中缀字符串 的双向转换
 */
import type { FormulaToken, FieldDef } from './types';

// ─── Token[] → 中缀字符串（存储格式） ─────────────────────────────

export function serializeTokens(tokens: FormulaToken[]): string {
  const parts: string[] = [];
  for (const token of tokens) {
    switch (token.kind) {
      case 'field':
        parts.push(`[${token.code}]`);
        break;
      case 'operator':
        parts.push(` ${token.value} `);
        break;
      case 'number':
        parts.push(token.raw);
        break;
      case 'function':
        parts.push(token.name);
        break;
      case 'paren':
        parts.push(token.value);
        break;
      case 'comma':
        parts.push(', ');
        break;
    }
  }
  // 合并多余空格
  return parts.join('').replace(/\s+/g, ' ').trim();
}

// ─── 中缀字符串 → Token[]（加载解析） ─────────────────────────────

export function parseInfixToTokens(
  infix: string,
  fieldMap: Map<string, { label: string; unit?: string }>,
): FormulaToken[] {
  if (!infix || !infix.trim()) return [];

  // 先标准化旧格式
  const normalized = infix.replace(/\$\{([^}]+)\}/g, '[$1]');
  const tokens: FormulaToken[] = [];
  let pos = 0;
  const input = normalized.trim();

  while (pos < input.length) {
    // 跳过空白
    if (/\s/.test(input[pos]!)) {
      pos++;
      continue;
    }

    // 字段引用 [code]
    if (input[pos] === '[') {
      const end = input.indexOf(']', pos + 1);
      if (end === -1) break;
      const code = input.slice(pos + 1, end).trim();
      const meta = fieldMap.get(code);
      tokens.push({ kind: 'field', code, label: meta?.label ?? code, unit: meta?.unit });
      pos = end + 1;
      continue;
    }

    // 数字
    if (/\d/.test(input[pos]!)) {
      let numStr = '';
      while (pos < input.length && /[\d.]/.test(input[pos]!)) {
        numStr += input[pos];
        pos++;
      }
      tokens.push({ kind: 'number', value: parseFloat(numStr), raw: numStr });
      continue;
    }

    // 运算符
    if ('+-*/'.includes(input[pos]!)) {
      tokens.push({ kind: 'operator', value: input[pos] as '+' | '-' | '*' | '/' });
      pos++;
      continue;
    }

    // 括号
    if (input[pos] === '(') {
      tokens.push({ kind: 'paren', value: '(' });
      pos++;
      continue;
    }
    if (input[pos] === ')') {
      tokens.push({ kind: 'paren', value: ')' });
      pos++;
      continue;
    }

    // 逗号
    if (input[pos] === ',') {
      tokens.push({ kind: 'comma' });
      pos++;
      continue;
    }

    // 函数名（大写字母开头）
    if (/[A-Z_]/.test(input[pos]!)) {
      let name = '';
      while (pos < input.length && /[A-Z_0-9]/.test(input[pos]!)) {
        name += input[pos];
        pos++;
      }
      tokens.push({ kind: 'function', name });
      continue;
    }

    // 未知字符跳过
    pos++;
  }

  return tokens;
}

// ─── 旧格式标准化（裸中文变量名 → [code] 括号格式） ────────────────

export function normalizeLegacyFormula(
  formula: string,
  allFields: FieldDef[],
): string {
  if (!formula) return formula;

  // 先处理 ${code} 格式
  let result = formula.replace(/\$\{([^}]+)\}/g, '[$1]');

  // 如果已经全是 [code] 格式，直接返回
  if (/\[.+?\]/.test(result) && !/[\u4e00-\u9fff]/.test(result.replace(/\[.*?\]/g, ''))) {
    return result;
  }

  // 尝试将裸中文名替换为 [code] 格式
  // 按 label 长度降序排列，避免短名称误匹配
  const sortedFields = [...allFields].sort((a, b) => b.label.length - a.label.length);
  for (const field of sortedFields) {
    // 只替换不在方括号内的裸中文名
    const escaped = field.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(`(?<!\\[)${escaped}(?!\\])`, 'g'), `[${field.code}]`);
  }

  return result;
}

// ─── 构建字段查找 Map ───────────────────────────────────────────

export function buildFieldMap(
  fields: FieldDef[],
): Map<string, { label: string; unit?: string }> {
  const map = new Map<string, { label: string; unit?: string }>();
  for (const f of fields) {
    map.set(f.code, { label: f.label, unit: f.unit });
  }
  return map;
}
