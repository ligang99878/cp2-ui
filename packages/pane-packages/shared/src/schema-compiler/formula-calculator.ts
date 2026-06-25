/**
 * 派生字段公式计算器（前端统一实现）
 *
 * 基于 DataContract 字段定义，提供两种计算模式：
 *
 * 1. computeDerivedFromContract — 全量计算（拓扑排序 + 循环检测）
 *    用于初始化行数据、表单验证 Tab 展示
 *
 * 2. computeDerivedIncremental — 增量计算（BFS 下游依赖链）
 *    用于 AG Grid 单元格编辑后的局部刷新
 *
 * 两种模式共享同一套 derivedMap 构建逻辑和 evaluateFormula 调用，
 * 确保同一公式在任何路径下产出一致的结果。
 */

import {
  evaluateFormula,
  detectCycles,
  formulaToDisplay,
  type CycleDetectInput,
  type FormulaEvalResult,
} from '../utils/formula-engine';
import { evaluateRpn } from '../utils/rpn-evaluator';
import type { RpnToken } from '../utils/rpn-types';
import type { DataContractField } from './types';

export interface DerivedCalcResult {
  code: string;
  label: string;
  formula: string;
  formulaDisplay: string;
  result: FormulaEvalResult;
}

// ═══════════════════════════════════════════════════════════════════
// 内部工具
// ═══════════════════════════════════════════════════════════════════

interface DerivedDef {
  formula?: string;
  expression?: RpnToken[];
  dependsOn: string[];
}

/** 从 DataContractField[] 提取派生字段映射 */
function buildDerivedMap(contractFields: DataContractField[]): Map<string, DerivedDef> {
  const map = new Map<string, DerivedDef>();
  for (const f of contractFields) {
    if (f.derived?.expression) {
      // 优先使用 RPN expression
      map.set(f.field, { expression: f.derived.expression, dependsOn: f.derived.dependsOn ?? [] });
    } else if (f.derived?.formula) {
      // fallback: 旧格式中缀字符串
      map.set(f.field, { formula: f.derived.formula, dependsOn: f.derived.dependsOn ?? [] });
    }
  }
  return map;
}

/** 从 derivedMap 构建反向依赖映射（field → 依赖它的派生字段列表） */
function buildReverseDeps(derivedMap: Map<string, DerivedDef>): Map<string, string[]> {
  const reverse = new Map<string, string[]>();
  for (const [field, def] of derivedMap) {
    for (const dep of def.dependsOn) {
      if (!reverse.has(dep)) reverse.set(dep, []);
      reverse.get(dep)!.push(field);
    }
  }
  return reverse;
}

/** 从行数据和字段定义构建公式变量上下文 */
function buildVariables(
  rowData: Record<string, unknown>,
  contractFields: DataContractField[],
): Record<string, number | string | null | undefined> {
  const variables: Record<string, number | string | null | undefined> = {};
  for (const f of contractFields) {
    const raw = rowData[f.field];
    if (raw === undefined || raw === null || raw === '') {
      variables[f.field] = raw as null | undefined;
    } else if (f.type === 'number' || f.type === 'integer') {
      const n = Number(raw);
      variables[f.field] = isNaN(n) ? String(raw) : n;
    } else {
      variables[f.field] = String(raw);
    }
  }
  return variables;
}

// ═══════════════════════════════════════════════════════════════════
// 公共 API
// ═══════════════════════════════════════════════════════════════════

/**
 * 全量派生计算：按拓扑顺序计算所有 DERIVED 字段。
 *
 * 包含循环检测，适用于行初始化和表单验证场景。
 */
export function computeDerivedFromContract(
  rowData: Record<string, unknown>,
  contractFields: DataContractField[],
): { calcResults: DerivedCalcResult[]; newRowData: Record<string, unknown> } {
  const derivedMap = buildDerivedMap(contractFields);

  if (derivedMap.size === 0) {
    return { calcResults: [], newRowData: rowData };
  }

  // 拓扑排序输入
  const allChars: CycleDetectInput[] = contractFields.map((f) => {
    const d = derivedMap.get(f.field);
    return d
      ? { code: f.field, role: 'DERIVED', dependsOnCodes: d.dependsOn }
      : { code: f.field, role: 'VARIANT', dependsOnCodes: [] };
  });

  // 拓扑排序 + 循环检测
  const topoResult = detectCycles(allChars);
  if (!topoResult.valid) {
    return {
      calcResults: [{
        code: '_cycle_error',
        label: '循环依赖',
        formula: '',
        formulaDisplay: '',
        result: { success: false, error: topoResult.error },
      }],
      newRowData: rowData,
    };
  }

  // 构建变量上下文 + codeNameMap
  const variables = buildVariables(rowData, contractFields);
  const codeNameMap: Record<string, string> = {};
  for (const f of contractFields) {
    codeNameMap[f.field] = f.label;
  }

  // 按拓扑序计算
  const calcResults: DerivedCalcResult[] = [];
  const newRowData = { ...rowData };

  for (const code of topoResult.order) {
    const d = derivedMap.get(code);
    if (!d) continue;

    // 双路径求值：优先 RPN，fallback 旧中缀
    let evalResult: FormulaEvalResult;
    if (d.expression) {
      const rpnResult = evaluateRpn(d.expression, variables as Record<string, number | null | undefined>);
      evalResult = rpnResult.success
        ? { success: true, value: rpnResult.value }
        : { success: false, error: rpnResult.error };
    } else if (d.formula) {
      evalResult = evaluateFormula(d.formula, variables);
    } else {
      evalResult = { success: false, error: '无公式定义' };
    }

    if (evalResult.success && evalResult.value !== undefined) {
      variables[code] = evalResult.value as number | string;
      newRowData[code] = evalResult.value;
    }

    const displayFormula = d.formula
      ? formulaToDisplay(d.formula, codeNameMap)
      : `RPN[${d.expression?.length ?? 0} tokens]`;
    calcResults.push({
      code,
      label: codeNameMap[code] ?? code,
      formula: d.formula ?? JSON.stringify(d.expression),
      formulaDisplay: displayFormula,
      result: evalResult,
    });
  }

  return { calcResults, newRowData };
}

/**
 * 增量派生计算：仅重算 changedField 的下游依赖链。
 *
 * 使用 BFS 遍历反向依赖图，按依赖深度顺序求值。
 * 适用于 AG Grid 单元格编辑后的局部刷新。
 *
 * @returns 变更的 {field: value} 字典（仅包含值发生变化的字段）
 */
export function computeDerivedIncremental(
  changedField: string,
  rowData: Record<string, unknown>,
  contractFields: DataContractField[],
): Record<string, unknown> {
  const derivedMap = buildDerivedMap(contractFields);
  if (derivedMap.size === 0) return {};

  const reverseDeps = buildReverseDeps(derivedMap);
  const updates: Record<string, unknown> = {};
  const queue = [changedField];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);

    const affected = reverseDeps.get(current);
    if (!affected) continue;

    for (const field of affected) {
      if (visited.has(field)) continue;
      const def = derivedMap.get(field);
      if (!def) continue;

      const variables: Record<string, number | string | null | undefined> = {};
      for (const dep of def.dependsOn) {
        const val = updates[dep] !== undefined ? updates[dep] : rowData[dep];
        variables[dep] = val as number | string | null | undefined;
      }

      // 双路径求值
      let result: FormulaEvalResult;
      if (def.expression) {
        const rpnResult = evaluateRpn(def.expression, variables as Record<string, number | null | undefined>);
        result = rpnResult.success
          ? { success: true, value: rpnResult.value }
          : { success: false, error: rpnResult.error };
      } else if (def.formula) {
        result = evaluateFormula(def.formula, variables);
      } else {
        result = { success: false, error: '无公式定义' };
      }
      if (result.success && result.value != null) {
        updates[field] = result.value;
        queue.push(field);
      }
    }
  }

  return updates;
}
