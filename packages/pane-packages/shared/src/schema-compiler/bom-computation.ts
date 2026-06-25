/**
 * BOM 选配计算工具（下游本地执行层）
 *
 * 本模块提供 BOM 选配的类型定义和纯函数计算工具，
 * 供下游系统基于 BomContract 本地执行实时计算（UI 预览）。
 *
 * 核心职责：
 * - BomSelections：用户在选配表单中的选择状态
 * - buildDefaultBomSelections()：从 BomContract 生成默认选择
 * - computeBomQuantities()：基于选择 + 订单数量，按 formulaEvalOrder 求值各行用量
 */

import type { BomContract, BomLineContract, BomLineFormula } from './types';
import type { RpnToken } from '../utils/rpn-types';
import { isFieldToken, isNumToken, isOpToken, isFuncToken } from '../utils/rpn-types';

// ═══════════════════════════════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════════════════════════════

/** 单个工序步骤的选择状态 */
export interface BomStepSelection {
  /** 选中的工序 ID（配置型步骤时由用户选择） */
  operationId?: string;
  /** 是否启用该步骤（可选步骤时可跳过） */
  enabled: boolean;
}

/** 单个物料行的选择状态 */
export interface BomLineSelection {
  /** 选中的物料 ID（配置型行时由用户从候选中选择） */
  materialId?: string;
  /** 是否启用该行（可选行时可跳过） */
  enabled: boolean;
  /** 用户覆盖数量（如用户手动修改了数量） */
  quantityOverride?: number;
}

/** BOM 选配的完整用户选择状态 */
export interface BomSelections {
  /** 订单数量（影响所有行的用量计算） */
  orderQuantity: number;
  /** 工序步骤选择 Map（stepId → 选择状态） */
  steps: Record<string, BomStepSelection>;
  /** 物料行选择 Map（lineId → 选择状态） */
  lines: Record<string, BomLineSelection>;
  /** 特征值输入（公式变量来源，fieldKey → 值） */
  characteristicValues: Record<string, number | string>;
}

/** 单行计算结果 */
export interface BomLineQuantityResult {
  /** 行 ID */
  lineId: string;
  /** 基础数量（公式计算结果或手动输入） */
  baseQuantity: number;
  /** 含损耗的实际需求数量 */
  netQuantity: number;
  /** 公式是否成功求值 */
  formulaResolved: boolean;
  /** 求值失败时的错误信息 */
  error?: string;
}

/** computeBomQuantities 的完整返回结果 */
export interface BomQuantityResult {
  /** 各行的计算结果（按 formulaEvalOrder 顺序） */
  lines: BomLineQuantityResult[];
  /** 是否存在未解析的公式（至少一行 formulaResolved=false） */
  hasUnresolved: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════════════

/**
 * 从 BomContract 生成默认的用户选择状态。
 *
 * 规则：
 * - 标准型步骤/行：自动启用，operationId/materialId 取编译时的固定值
 * - 配置型步骤/行：启用但不选择（等待用户从候选中选取）
 * - 可选步骤/行：默认启用（用户可手动跳过）
 * - orderQuantity 默认 1
 */
export function buildDefaultBomSelections(contract: BomContract): BomSelections {
  const steps: Record<string, BomStepSelection> = {};
  const lines: Record<string, BomLineSelection> = {};

  for (const step of contract.steps) {
    steps[step.stepId] = {
      operationId: step.operationId ?? undefined,
      enabled: true,
    };

    for (const line of step.lines) {
      lines[line.lineId] = {
        materialId: line.materialId ?? undefined,
        enabled: true,
        quantityOverride: undefined,
      };
    }
  }

  return {
    orderQuantity: 1,
    steps,
    lines,
    characteristicValues: {},
  };
}

/**
 * 基于用户选择和订单数量，按 formulaEvalOrder 计算各物料行的实际需求数量。
 *
 * 计算逻辑：
 * 1. 按 formulaEvalOrder 顺序遍历（保证依赖关系）
 * 2. 对每一行：
 *    - 如果用户有 quantityOverride → 使用覆盖值
 *    - 如果行有 formula → 解析变量并求值
 *    - 否则 → 使用编译时的 baseQuantity
 * 3. netQuantity = baseQuantity * (1 + lossRate) * orderQuantity
 *
 * @param contract BOM 编译产物
 * @param selections 用户的选配状态
 * @returns 各行的计算结果
 */
export function computeBomQuantities(
  contract: BomContract,
  selections: BomSelections,
): BomQuantityResult {
  // 建立 lineId → BomLineContract 的快速查找
  const lineMap = new Map<string, BomLineContract>();
  for (const step of contract.steps) {
    for (const line of step.lines) {
      lineMap.set(line.lineId, line);
    }
  }

  // 存储已计算行的 baseQuantity（供后续行公式引用）
  const resolvedQuantities = new Map<string, number>();
  const results: BomLineQuantityResult[] = [];
  let hasUnresolved = false;

  // 按拓扑排序顺序依次求值
  const evalOrder = contract.formulaEvalOrder.length > 0
    ? contract.formulaEvalOrder
    : [...lineMap.keys()].filter((id) => lineMap.get(id)?.formula);

  for (const lineId of evalOrder) {
    const line = lineMap.get(lineId);
    if (!line) continue;

    const lineSelection = selections.lines[lineId];

    // 跳过未启用的行
    if (lineSelection && !lineSelection.enabled) {
      resolvedQuantities.set(lineId, 0);
      results.push({
        lineId,
        baseQuantity: 0,
        netQuantity: 0,
        formulaResolved: true,
      });
      continue;
    }

    // 确定 baseQuantity
    let baseQuantity: number;
    let formulaResolved = true;
    let error: string | undefined;

    if (lineSelection?.quantityOverride != null) {
      // 用户手动覆盖
      baseQuantity = lineSelection.quantityOverride;
    } else if (line.formula) {
      // 公式求值
      const evalResult = evaluateFormula(
        line.formula,
        selections.characteristicValues,
        resolvedQuantities,
      );
      if (evalResult.success) {
        baseQuantity = evalResult.value;
      } else {
        baseQuantity = line.quantity; // fallback 到编译时的基础数量
        formulaResolved = false;
        hasUnresolved = true;
        error = evalResult.error;
      }
    } else {
      baseQuantity = line.quantity;
    }

    resolvedQuantities.set(lineId, baseQuantity);

    const netQuantity = baseQuantity * (1 + line.lossRate) * selections.orderQuantity;

    results.push({
      lineId,
      baseQuantity,
      netQuantity,
      formulaResolved,
      error,
    });
  }

  return { lines: results, hasUnresolved };
}

// ═══════════════════════════════════════════════════════════════════
// 内部辅助
// ═══════════════════════════════════════════════════════════════════

interface FormulaEvalSuccess {
  success: true;
  value: number;
}

interface FormulaEvalFailure {
  success: false;
  error: string;
}

type FormulaEvalResult = FormulaEvalSuccess | FormulaEvalFailure;

/**
 * 解析并求值单个公式。
 *
 * 变量解析优先级：
 * 1. resolvedQuantities（已计算的其他行的 baseQuantity）
 * 2. characteristicValues（用户填入的特征值）
 * 3. 无法解析 → 返回失败
 */
function evaluateFormula(
  formula: BomLineFormula,
  characteristicValues: Record<string, number | string>,
  resolvedQuantities: Map<string, number>,
): FormulaEvalResult {
  // 如果有预编译 RPN，使用 RPN 求值（更快、更可靠）
  if (formula.rpn && formula.rpn.length > 0) {
    return evaluateRpn(formula.rpn, characteristicValues, resolvedQuantities);
  }

  // 否则使用简单的表达式替换求值
  return evaluateExpression(formula.expression, formula.variables, characteristicValues, resolvedQuantities);
}

/**
 * RPN（逆波兰表达式）栈式求值
 */
function evaluateRpn(
  rpn: RpnToken[],
  characteristicValues: Record<string, number | string>,
  resolvedQuantities: Map<string, number>,
): FormulaEvalResult {
  const stack: number[] = [];

  for (const token of rpn) {
    if (isNumToken(token)) {
      stack.push(token.num);
    } else if (isFieldToken(token)) {
      const val = resolveVariable(token.field, characteristicValues, resolvedQuantities);
      if (val === undefined) {
        return { success: false, error: `Variable "${token.field}" unresolved` };
      }
      stack.push(val);
    } else if (isOpToken(token)) {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) {
        return { success: false, error: `Stack underflow at operator "${token.op}"` };
      }
      const result = applyOp(token.op, a, b);
      if (result === undefined) {
        return { success: false, error: `Division by zero at operator "${token.op}"` };
      }
      stack.push(result);
    } else if (isFuncToken(token)) {
      const argCount = token.arity;
      const args: number[] = [];
      for (let i = 0; i < argCount; i++) {
        const v = stack.pop();
        if (v === undefined) return { success: false, error: `Stack underflow at function "${token.func}"` };
        args.unshift(v);
      }
      const fnResult = applyFn(token.func, args);
      if (fnResult === undefined) {
        return { success: false, error: `Unknown function "${token.func}"` };
      }
      stack.push(fnResult);
    }
  }

  if (stack.length !== 1) {
    return { success: false, error: `Invalid RPN: stack has ${stack.length} values` };
  }

  return { success: true, value: stack[0]! };
}

/**
 * 简单表达式替换求值（fallback，当无 RPN 时使用）
 */
function evaluateExpression(
  expression: string,
  variables: Record<string, string>,
  characteristicValues: Record<string, number | string>,
  resolvedQuantities: Map<string, number>,
): FormulaEvalResult {
  let expr = expression;

  // 替换所有 ${varName} 为实际数值
  for (const [varName, varSource] of Object.entries(variables)) {
    const val = resolveVariable(varSource, characteristicValues, resolvedQuantities);
    if (val === undefined) {
      return { success: false, error: `Variable "${varName}" (source: "${varSource}") unresolved` };
    }
    expr = expr.replace(new RegExp(`\\$\\{${escapeRegex(varName)}\\}`, 'g'), String(val));
  }

  // 安全求值：只允许数字、运算符、括号、空格
  if (!/^[\d\s+\-*/().]+$/.test(expr)) {
    return { success: false, error: `Unsafe expression: "${expr}"` };
  }

  try {
    // 安全：表达式已经上方正则白名单过滤（仅含数字、运算符、括号、空格），故这里使用 Function 构造器
    const result = new Function(`"use strict"; return (${expr});`)() as number;
    if (typeof result !== 'number' || !isFinite(result)) {
      return { success: false, error: `Expression evaluated to non-finite: ${result}` };
    }
    return { success: true, value: result };
  } catch (e) {
    return { success: false, error: `Expression eval failed: ${(e as Error).message}` };
  }
}

/** 解析变量值（优先从已计算行量取，其次从特征值取） */
function resolveVariable(
  source: string,
  characteristicValues: Record<string, number | string>,
  resolvedQuantities: Map<string, number>,
): number | undefined {
  // 尝试从已计算行取值
  if (resolvedQuantities.has(source)) {
    return resolvedQuantities.get(source);
  }

  // 尝试从特征值取值
  const charVal = characteristicValues[source];
  if (charVal !== undefined) {
    const num = typeof charVal === 'number' ? charVal : parseFloat(charVal);
    if (isFinite(num)) return num;
  }

  return undefined;
}

/** 应用二元运算符 */
function applyOp(op: string, a: number, b: number): number | undefined {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? undefined : a / b;
    default: return undefined;
  }
}

/** 应用内置函数 */
function applyFn(name: string, args: number[]): number | undefined {
  switch (name.toLowerCase()) {
    case 'round': return Math.round(args[0]!);
    case 'ceil': return Math.ceil(args[0]!);
    case 'floor': return Math.floor(args[0]!);
    case 'abs': return Math.abs(args[0]!);
    case 'max': return Math.max(...args);
    case 'min': return Math.min(...args);
    case 'sqrt': return Math.sqrt(args[0]!);
    default: return undefined;
  }
}

/** 转义正则特殊字符 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
