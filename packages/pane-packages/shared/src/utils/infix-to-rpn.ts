/**
 * 中缀表达式 → RPN 转换器（Shunting Yard 算法）
 *
 * 用户输入的中缀表达式（如 "ROUND([length] * [width] / 1000000, 2)"）
 * 在写入时标准化为 RPN JSON 数组存储。
 *
 * 变量语法：[propertyCode] 或 [Object.propertyCode]
 */

import { type RpnToken, RPN_BUILT_IN_FUNCTIONS } from './rpn-types';

// ─── 词法 Token 类型 ────────────────────────────────────────────

type LexToken =
  | { type: 'field'; value: string; raw: string }
  | { type: 'number'; value: number; raw: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'func'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

export type { LexToken };

// ─── 运算符优先级 ───────────────────────────────────────────────

const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
};

// ─── 词法分析（导出供前端序列化器复用） ─────────────────────────

export function tokenizeInfix(input: string): LexToken[] | { error: string } {
  const tokens: LexToken[] = [];
  let pos = 0;

  while (pos < input.length) {
    // 跳过空白
    if (/\s/.test(input[pos]!)) {
      pos++;
      continue;
    }

    // 字段引用：[xxx] 或 [Obj.xxx]
    if (input[pos] === '[') {
      const end = input.indexOf(']', pos + 1);
      if (end === -1) {
        return { error: `位置 ${pos}: 缺少闭合方括号 "]"` };
      }
      const fieldContent = input.slice(pos + 1, end).trim();
      if (fieldContent.length === 0) {
        return { error: `位置 ${pos}: 字段引用不能为空 "[]"` };
      }
      tokens.push({ type: 'field', value: fieldContent, raw: `[${fieldContent}]` });
      pos = end + 1;
      continue;
    }

    // 数字（含小数）
    if (/\d/.test(input[pos]!)) {
      let numStr = '';
      while (pos < input.length && /[\d.]/.test(input[pos]!)) {
        numStr += input[pos];
        pos++;
      }
      const num = parseFloat(numStr);
      if (isNaN(num)) {
        return { error: `无法解析数字: "${numStr}"` };
      }
      tokens.push({ type: 'number', value: num, raw: numStr });
      continue;
    }

    // 运算符
    if ('+-*/'.includes(input[pos]!)) {
      tokens.push({ type: 'op', value: input[pos] as '+' | '-' | '*' | '/' });
      pos++;
      continue;
    }

    // 左括号
    if (input[pos] === '(') {
      tokens.push({ type: 'lparen' });
      pos++;
      continue;
    }

    // 右括号
    if (input[pos] === ')') {
      tokens.push({ type: 'rparen' });
      pos++;
      continue;
    }

    // 逗号
    if (input[pos] === ',') {
      tokens.push({ type: 'comma' });
      pos++;
      continue;
    }

    // 函数名：大写字母开头的标识符后跟 "("
    if (/[A-Z_]/.test(input[pos]!)) {
      let name = '';
      while (pos < input.length && /[A-Z_0-9]/.test(input[pos]!)) {
        name += input[pos];
        pos++;
      }
      // 检查后面是否是 "("（跳过空白）
      let lookAhead = pos;
      while (lookAhead < input.length && /\s/.test(input[lookAhead]!)) lookAhead++;
      if (lookAhead < input.length && input[lookAhead] === '(') {
        if (!RPN_BUILT_IN_FUNCTIONS.has(name)) {
          return { error: `未知函数: ${name}` };
        }
        tokens.push({ type: 'func', value: name });
      } else {
        // 不是函数调用 → 视为错误（变量必须用 [xxx] 包裹）
        return { error: `非法标识符 "${name}"，变量引用请使用 [编码] 格式` };
      }
      continue;
    }

    // 非法字符
    return { error: `位置 ${pos}: 非法字符 "${input[pos]}"` };
  }

  return tokens;
}

// ─── Shunting Yard 核心 ─────────────────────────────────────────

export interface InfixToRpnResult {
  tokens: RpnToken[];
  dependsOn: string[];
}

/**
 * 将中缀表达式转换为 RPN token 数组。
 *
 * @param input - 中缀表达式，如 "ROUND([length] * [width] / 1000000, 2)"
 * @returns 转换结果或错误
 *
 * @example
 * infixToRpn('[qualifiedQty] / [totalQty]')
 * // => { tokens: [{field:"qualifiedQty"},{field:"totalQty"},{op:"/"}], dependsOn: ["qualifiedQty","totalQty"] }
 */
export function infixToRpn(input: string): InfixToRpnResult | { error: string } {
  if (!input || input.trim().length === 0) {
    return { error: '公式不能为空' };
  }

  const lexResult = tokenizeInfix(input.trim());
  if ('error' in lexResult) {
    return lexResult;
  }

  const lexTokens = lexResult;
  if (lexTokens.length === 0) {
    return { error: '公式不能为空' };
  }

  // Shunting Yard 算法
  const output: RpnToken[] = [];
  const opStack: Array<{ type: 'op'; value: string; precedence: number } | { type: 'lparen' } | { type: 'func'; value: string; arity: number }> = [];
  const dependsOn = new Set<string>();

  // 用于判断一元负号的上下文
  let prevTokenType: string | null = null;

  for (let i = 0; i < lexTokens.length; i++) {
    const tok = lexTokens[i]!;

    switch (tok.type) {
      case 'number':
        output.push({ num: tok.value });
        prevTokenType = 'operand';
        break;

      case 'field':
        output.push({ field: tok.value });
        dependsOn.add(tok.value);
        prevTokenType = 'operand';
        break;

      case 'func':
        opStack.push({ type: 'func', value: tok.value, arity: 1 });
        prevTokenType = 'func';
        break;

      case 'lparen':
        opStack.push({ type: 'lparen' });
        prevTokenType = 'lparen';
        break;

      case 'rparen': {
        // pop 直到遇到 lparen
        let foundLparen = false;
        while (opStack.length > 0) {
          const top = opStack[opStack.length - 1]!;
          if (top.type === 'lparen') {
            opStack.pop();
            foundLparen = true;
            break;
          }
          const popped = opStack.pop()!;
          if (popped.type === 'op') {
            output.push({ op: popped.value as '+' | '-' | '*' | '/' });
          } else if (popped.type === 'func') {
            output.push({ func: popped.value, arity: popped.arity });
          }
        }
        if (!foundLparen) {
          return { error: '括号不配对：多余的右括号' };
        }
        // 如果栈顶是函数，弹出
        if (opStack.length > 0 && opStack[opStack.length - 1]!.type === 'func') {
          const funcItem = opStack.pop() as { type: 'func'; value: string; arity: number };
          output.push({ func: funcItem.value, arity: funcItem.arity });
        }
        prevTokenType = 'operand';
        break;
      }

      case 'comma': {
        // pop 直到 lparen（函数参数分隔）
        while (opStack.length > 0) {
          const top = opStack[opStack.length - 1]!;
          if (top.type === 'lparen') break;
          const popped = opStack.pop()!;
          if (popped.type === 'op') {
            output.push({ op: popped.value as '+' | '-' | '*' | '/' });
          } else if (popped.type === 'func') {
            output.push({ func: popped.value, arity: popped.arity });
          }
        }
        // 递增最近函数的 arity
        for (let j = opStack.length - 1; j >= 0; j--) {
          if (opStack[j]!.type === 'func') {
            (opStack[j]! as { arity: number }).arity++;
            break;
          }
        }
        prevTokenType = 'comma';
        break;
      }

      case 'op': {
        // 一元负号检测：- 出现在开头/左括号后/运算符后/逗号后
        if (tok.value === '-' && (prevTokenType === null || prevTokenType === 'lparen' || prevTokenType === 'op' || prevTokenType === 'comma' || prevTokenType === 'func')) {
          // 一元负号 → 插入 0，再作为二元减法
          output.push({ num: 0 });
        }

        const currentPrec = PRECEDENCE[tok.value]!;
        // pop 优先级 >= 当前的运算符
        while (opStack.length > 0) {
          const top = opStack[opStack.length - 1]!;
          if (top.type !== 'op') break;
          if (top.precedence < currentPrec) break;
          opStack.pop();
          output.push({ op: top.value as '+' | '-' | '*' | '/' });
        }
        opStack.push({ type: 'op', value: tok.value, precedence: currentPrec });
        prevTokenType = 'op';
        break;
      }
    }
  }

  // 弹出剩余运算符
  while (opStack.length > 0) {
    const top = opStack.pop()!;
    if (top.type === 'lparen') {
      return { error: '括号不配对：缺少右括号' };
    }
    if (top.type === 'op') {
      output.push({ op: top.value as '+' | '-' | '*' | '/' });
    } else if (top.type === 'func') {
      output.push({ func: top.value, arity: (top as { arity: number }).arity });
    }
  }

  return {
    tokens: output,
    dependsOn: Array.from(dependsOn),
  };
}
