/**
 * Rule Engine（规则求值引擎）
 *
 * 纯函数引擎，对一组 ContractRule 在给定数据上求值，
 * 返回所有条件匹配的规则动作。
 *
 * 设计原则：
 * - 纯函数，无副作用，前后端通用
 * - 支持全部 10 种运算符 + 全部 6 种动作
 * - 多条规则作用于同一字段时全部输出（不合并），由消费端决定优先级
 *
 * 使用方式：
 * ```ts
 * import { evaluateRules } from '@pane/shared';
 * const results = evaluateRules(dataContract.rules, rowData);
 * ```
 */

import type { ContractRule, RuleOperator } from './types';
import type { RuleAction } from './types';
import { parseValue, parseArrayValue } from './parse-utils';

// ═══════════════════════════════════════════════════════════════════
// 公共类型
// ═══════════════════════════════════════════════════════════════════

/** 规则求值结果（单条触发的动作） */
export interface RuleEvalResult {
  /** 目标字段 key */
  field: string;
  /** 触发的动作 */
  action: RuleAction;
  /** 动作附加值（SET_VALUE 时为赋值内容） */
  value?: unknown;
}

// ═══════════════════════════════════════════════════════════════════
// 公共 API
// ═══════════════════════════════════════════════════════════════════

/**
 * 对一组 ContractRule 求值，返回当前数据下所有触发的动作。
 *
 * @param rules - 统一规则列表（来自 dataContract.rules）
 * @param data - 当前行数据（key-value 对）
 * @returns 所有条件匹配的规则动作
 */
export function evaluateRules(
  rules: ContractRule[],
  data: Record<string, unknown>,
): RuleEvalResult[] {
  const results: RuleEvalResult[] = [];

  for (const rule of rules) {
    const fieldValue = data[rule.whenFieldKey];

    if (matchCondition(fieldValue, rule.whenOperator, rule.whenValue)) {
      const result: RuleEvalResult = {
        field: rule.thenFieldKey,
        action: rule.thenAction,
      };

      if (rule.thenAction === 'SET_VALUE' && rule.thenValue != null) {
        result.value = parseValue(rule.thenValue);
      }

      results.push(result);
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════
// 内部函数
// ═══════════════════════════════════════════════════════════════════

/**
 * 单条规则条件匹配。
 *
 * 支持全部 10 种运算符：
 * - EQ / NEQ — 等值 / 不等
 * - IN / NOT_IN — 包含 / 不包含（逗号分隔或 JSON 数组）
 * - GT / GTE / LT / LTE — 数值比较
 * - IS_EMPTY / IS_NOT_EMPTY — 空值判断
 */
function matchCondition(
  fieldValue: unknown,
  operator: RuleOperator,
  compareValue: string | null,
): boolean {
  switch (operator) {
    case 'EQ':
      return looseEqual(fieldValue, compareValue);

    case 'NEQ':
      return !looseEqual(fieldValue, compareValue);

    case 'IN': {
      const items = parseArrayValue(compareValue);
      return items.some((item) => looseEqual(fieldValue, String(item)));
    }

    case 'NOT_IN': {
      const items = parseArrayValue(compareValue);
      return !items.some((item) => looseEqual(fieldValue, String(item)));
    }

    case 'GT':
      return toNumber(fieldValue) > toNumber(compareValue);

    case 'GTE':
      return toNumber(fieldValue) >= toNumber(compareValue);

    case 'LT':
      return toNumber(fieldValue) < toNumber(compareValue);

    case 'LTE':
      return toNumber(fieldValue) <= toNumber(compareValue);

    case 'IS_EMPTY':
      return isEmpty(fieldValue);

    case 'IS_NOT_EMPTY':
      return !isEmpty(fieldValue);

    default:
      return false;
  }
}

/** 宽松等值比较（字符串化后比较，兼容 number/string/boolean 混合） */
function looseEqual(a: unknown, b: unknown): boolean {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

/** 空值判断 */
function isEmpty(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === 'string') return value.trim() === '';
  return false;
}

/** 安全转数值 */
function toNumber(value: unknown): number {
  if (value == null) return 0;
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}


