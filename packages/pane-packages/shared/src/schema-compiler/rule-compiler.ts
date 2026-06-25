/**
 * Rule Compiler（规则编译器）
 *
 * 将 FormDefinition 声明式规则编译为双通道产物：
 *
 * 1. contractRules（统一输出）
 *    - 全部 6 种动作统一为 ContractRule[]，供下游系统和渲染器消费
 *
 * 2. JSON Schema 层（schemaConditions，内部兼容）
 *    - REQUIRE → if/then: required
 *    - OPTIONAL → if/then: 移除 required（用空 then 表达）
 *    - SET_VALUE → if/then: default / const
 *
 * 编译策略：
 * - 每条规则独立编译为一个 if/then 对象（放入 allOf）
 * - 多条规则作用于同一目标字段时各自独立，由 JSON Schema allOf 语义合并
 */

import type {
  JsonSchema,
  RuleCompileResult,
  ContractRule,
  TemplateRuleOverride,
} from './types';
import { RuleAction } from './types';
import { parseValue, parseNumericValue, parseArrayValue } from './parse-utils';

// ═══════════════════════════════════════════════════════════════════
// 公共 API
// ═══════════════════════════════════════════════════════════════════

/**
 * 编译一组模板规则。
 *
 * @param rules - 模板规则数组（含 isActive 标记）
 * @returns 双通道编译结果（contractRules + schemaConditions）
 */
export function compileRules(rules: TemplateRuleOverride[]): RuleCompileResult {
  const contractRules: ContractRule[] = [];
  const schemaConditions: JsonSchema[] = [];

  const activeRules = rules.filter((r) => r.isActive);

  for (const rule of activeRules) {
    const action = rule.thenAction as string;

    // 统一通道：所有 6 种动作都进入 contractRules
    contractRules.push({
      whenFieldKey: rule.whenFieldKey,
      whenOperator: rule.whenOperator as ContractRule['whenOperator'],
      whenValue: rule.whenValue,
      thenFieldKey: rule.thenFieldKey,
      thenAction: action as ContractRule['thenAction'],
      thenValue: rule.thenValue ?? null,
      source: 'template',
    });

    // 内部兼容通道：schemaConditions（REQUIRE/OPTIONAL/SET_VALUE）
    if (isSchemaAction(action)) {
      const condition = compileSchemaCondition(rule);
      if (condition) {
        schemaConditions.push(condition);
      }
    }
  }

  return { contractRules, schemaConditions };
}

// ═══════════════════════════════════════════════════════════════════
// 内部函数
// ═══════════════════════════════════════════════════════════════════

/** 判断是否为 JSON Schema 层动作 */
function isSchemaAction(action: string): boolean {
  return (
    action === RuleAction.REQUIRE ||
    action === RuleAction.OPTIONAL ||
    action === RuleAction.SET_VALUE
  );
}

/**
 * 将单条规则编译为 JSON Schema if/then 条件。
 *
 * 产物结构：
 * ```json
 * {
 *   "if": { "properties": { "<whenFieldKey>": <条件> }, "required": ["<whenFieldKey>"] },
 *   "then": { ... }
 * }
 * ```
 */
function compileSchemaCondition(rule: TemplateRuleOverride): JsonSchema | null {
  const ifClause = buildIfClause(rule.whenFieldKey, rule.whenOperator, rule.whenValue);
  if (!ifClause) return null;

  const thenClause = buildThenClause(rule.thenFieldKey, rule.thenAction, rule.thenValue);
  if (!thenClause) return null;

  return { if: ifClause, then: thenClause };
}

/**
 * 构建 if 条件子句。
 *
 * 运算符映射为 JSON Schema 关键字：
 * - EQ → const
 * - NEQ → not.const
 * - IN → enum
 * - NOT_IN → not.enum
 * - GT/GTE/LT/LTE → exclusiveMinimum/minimum/exclusiveMaximum/maximum
 * - IS_EMPTY → maxLength: 0 或 not + required
 * - IS_NOT_EMPTY → minLength: 1
 */
function buildIfClause(
  fieldKey: string,
  operator: string,
  value: string | null,
): JsonSchema | null {
  const fieldCondition = operatorToSchema(operator, value);
  if (!fieldCondition) return null;

  return {
    properties: { [fieldKey]: fieldCondition },
    required: [fieldKey],
  };
}

/** 将运算符 + 值转为 JSON Schema 属性约束 */
function operatorToSchema(operator: string, value: string | null): JsonSchema | null {
  switch (operator) {
    case 'EQ':
      return { const: parseValue(value) };

    case 'NEQ':
      return { not: { const: parseValue(value) } };

    case 'IN': {
      const items = parseArrayValue(value);
      return items.length > 0 ? { enum: items } : null;
    }

    case 'NOT_IN': {
      const items = parseArrayValue(value);
      return items.length > 0 ? { not: { enum: items } } : null;
    }

    case 'GT':
      return { exclusiveMinimum: parseNumericValue(value) };

    case 'GTE':
      return { minimum: parseNumericValue(value) };

    case 'LT':
      return { exclusiveMaximum: parseNumericValue(value) };

    case 'LTE':
      return { maximum: parseNumericValue(value) };

    case 'IS_EMPTY':
      return { maxLength: 0 };

    case 'IS_NOT_EMPTY':
      return { minLength: 1 };

    default:
      return null;
  }
}

/**
 * 构建 then 子句。
 *
 * 动作映射：
 * - REQUIRE → required: [thenFieldKey]
 * - OPTIONAL → 空对象（不强制 required，JSON Schema 默认行为）
 * - SET_VALUE → properties.thenFieldKey.const = thenValue
 */
function buildThenClause(
  fieldKey: string,
  action: string,
  value: string | null,
): JsonSchema | null {
  switch (action) {
    case RuleAction.REQUIRE:
      return { required: [fieldKey] };

    case RuleAction.OPTIONAL:
      // 条件满足时，该字段变为可选（不出现在 required 中）
      // JSON Schema 中无显式 "optional"，通过不添加 required 实现
      return {};

    case RuleAction.SET_VALUE:
      return {
        properties: {
          [fieldKey]: { const: parseValue(value) },
        },
      };

    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════════════════════
// 规则提示文本（向后兼容，供前端 UI 展示）
// ═══════════════════════════════════════════════════════════════════

const OP_LABELS: Record<string, string> = {
  EQ: '=', NEQ: '!=', IN: '包含', NOT_IN: '不包含',
  GT: '>', LT: '<', GTE: '>=', LTE: '<=',
  IS_EMPTY: '为空', IS_NOT_EMPTY: '不为空',
};

const ACTION_LABELS: Record<string, string> = {
  SHOW: '显示', HIDE: '隐藏', REQUIRE: '必填',
  OPTIONAL: '可选', SET_VALUE: '赋值', READONLY: '只读',
};

/** 格式化单条规则为可读提示文本 */
export function formatRuleHint(r: TemplateRuleOverride): string {
  const op = OP_LABELS[r.whenOperator] ?? r.whenOperator;
  const action = ACTION_LABELS[r.thenAction] ?? r.thenAction;
  const condition = r.whenValue
    ? `${r.whenFieldKey} ${op} "${r.whenValue}"`
    : `${r.whenFieldKey} ${op}`;
  return `当 ${condition} 时 → ${action}`;
}
