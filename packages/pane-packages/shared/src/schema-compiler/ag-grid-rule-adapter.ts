/**
 * AG Grid Rule Adapter（AG Grid 规则适配器）
 *
 * 将 ContractRule 求值结果转化为 AG Grid 列状态变更，
 * 消费方直接 apply 到 columnDefs 或 gridApi。
 *
 * 设计原则：
 * - 纯函数，无副作用
 * - 不依赖 AG Grid 运行时，只输出纯 JSON 配置
 * - 消费方根据 ColumnStateOverride 自行决定 apply 方式
 *
 * 使用方式：
 * ```ts
 * import { applyRulesToGrid } from '@pane/shared';
 * const overrides = applyRulesToGrid(dataContract.rules, rowData);
 * // 消费方：遍历 overrides，apply 到 gridApi.setColumnDefs() 或 columnState
 * ```
 */

import type { ContractRule } from './types';
import { RuleAction } from './types';
import { evaluateRules } from './rule-engine';
import type { RuleEvalResult } from './rule-engine';

// ═══════════════════════════════════════════════════════════════════
// 公共类型
// ═══════════════════════════════════════════════════════════════════

/** AG Grid 列状态覆盖（单个字段的变更指令） */
export interface ColumnStateOverride {
  /** 目标字段 key */
  field: string;
  /** 是否可编辑（READONLY → false） */
  editable?: boolean;
  /** 是否隐藏（HIDE → true, SHOW → false） */
  hide?: boolean;
  /** 是否必填（REQUIRE → true, OPTIONAL → false） */
  required?: boolean;
  /** 赋值（SET_VALUE 时写入 rowData） */
  setValue?: unknown;
}

// ═══════════════════════════════════════════════════════════════════
// 公共 API
// ═══════════════════════════════════════════════════════════════════

/**
 * 求值规则并转化为 AG Grid 列状态变更。
 *
 * @param rules - 统一规则列表（来自 dataContract.rules）
 * @param data - 当前行数据
 * @returns 列状态覆盖列表（消费方逐一 apply）
 */
export function applyRulesToGrid(
  rules: ContractRule[],
  data: Record<string, unknown>,
): ColumnStateOverride[] {
  const evalResults = evaluateRules(rules, data);
  return evalResults.map(resultToOverride);
}

// ═══════════════════════════════════════════════════════════════════
// 内部函数
// ═══════════════════════════════════════════════════════════════════

/** 将单条求值结果映射为 AG Grid 列状态覆盖 */
function resultToOverride(result: RuleEvalResult): ColumnStateOverride {
  const override: ColumnStateOverride = { field: result.field };

  switch (result.action) {
    case RuleAction.SHOW:
      override.hide = false;
      break;

    case RuleAction.HIDE:
      override.hide = true;
      break;

    case RuleAction.READONLY:
      override.editable = false;
      break;

    case RuleAction.REQUIRE:
      override.required = true;
      break;

    case RuleAction.OPTIONAL:
      override.required = false;
      break;

    case RuleAction.SET_VALUE:
      override.setValue = result.value;
      break;
  }

  return override;
}
