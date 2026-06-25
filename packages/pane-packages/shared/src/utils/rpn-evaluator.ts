/**
 * RPN 栈机求值器 — 纯函数，前后端共用
 *
 * 基于预编译的 RPN token 数组执行计算，零解析成本。
 */

import {
  type RpnToken,
  type RpnEvalResult,
  isFieldToken,
  isNumToken,
  isOpToken,
  isFuncToken,
} from './rpn-types';

// ─── 内置函数实现 ───────────────────────────────────────────────

type BuiltinFn = (args: number[]) => number;

const BUILTIN_FUNCTIONS: Record<string, BuiltinFn> = {
  ROUND: (args) => {
    const val = args[0]!;
    const precision = args[1] ?? 0;
    const factor = Math.pow(10, precision);
    return Math.round(val * factor) / factor;
  },
  ABS: (args) => Math.abs(args[0]!),
  IF: (args) => {
    return args[0]! ? args[1]! : (args[2] ?? 0);
  },
  SUM: (args) => args.reduce((a, b) => a + b, 0),
  AVG: (args) => {
    if (args.length === 0) return 0;
    return args.reduce((a, b) => a + b, 0) / args.length;
  },
  MAX: (args) => Math.max(...args),
  MIN: (args) => Math.min(...args),
};

// ─── 主函数 ─────────────────────────────────────────────────────

/**
 * 执行 RPN token 数组计算。
 *
 * @param tokens    - 预编译的 RPN token 数组
 * @param variables - 字段值映射（field code → 数值）
 * @returns 求值结果
 *
 * @example
 * evaluateRpn(
 *   [{ field: 'width' }, { field: 'height' }, { op: '*' }],
 *   { width: 100, height: 200 }
 * )
 * // => { success: true, value: 20000 }
 */
export function evaluateRpn(
  tokens: RpnToken[],
  variables: Record<string, number | null | undefined>,
): RpnEvalResult {
  if (!tokens || tokens.length === 0) {
    return { success: false, error: 'RPN 表达式为空' };
  }

  const stack: number[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;

    if (isNumToken(token)) {
      stack.push(token.num);
    } else if (isFieldToken(token)) {
      const val = variables[token.field];
      if (val === null || val === undefined) {
        return { success: false, error: `缺少变量: ${token.field}` };
      }
      if (typeof val !== 'number' || !isFinite(val)) {
        return { success: false, error: `变量 ${token.field} 不是有效数字` };
      }
      stack.push(val);
    } else if (isOpToken(token)) {
      if (stack.length < 2) {
        return { success: false, error: `运算符 "${token.op}" 缺少操作数` };
      }
      const b = stack.pop()!;
      const a = stack.pop()!;
      const result = applyOp(token.op, a, b);
      if (result.error) return result;
      stack.push(result.value!);
    } else if (isFuncToken(token)) {
      if (stack.length < token.arity) {
        return { success: false, error: `函数 ${token.func} 需要 ${token.arity} 个参数，栈中仅有 ${stack.length} 个` };
      }
      const args: number[] = [];
      for (let j = 0; j < token.arity; j++) {
        args.unshift(stack.pop()!);
      }
      const fn = BUILTIN_FUNCTIONS[token.func];
      if (!fn) {
        return { success: false, error: `未知函数: ${token.func}` };
      }
      const result = fn(args);
      if (!isFinite(result)) {
        return { success: false, error: `函数 ${token.func} 计算结果无效` };
      }
      stack.push(result);
    } else {
      return { success: false, error: `未知 token 类型: ${JSON.stringify(token)}` };
    }
  }

  if (stack.length !== 1) {
    return { success: false, error: `表达式不完整，栈中剩余 ${stack.length} 个值` };
  }

  return { success: true, value: stack[0]! };
}

// ─── 运算符执行 ─────────────────────────────────────────────────

function applyOp(op: string, a: number, b: number): RpnEvalResult {
  switch (op) {
    case '+': return { success: true, value: a + b };
    case '-': return { success: true, value: a - b };
    case '*': return { success: true, value: a * b };
    case '/':
      if (b === 0) return { success: false, error: '除数不能为零' };
      return { success: true, value: a / b };
    default:
      return { success: false, error: `未知运算符: ${op}` };
  }
}
