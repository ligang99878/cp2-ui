/**
 * Expression Evaluator — 条件表达式求值器
 * Condition expression evaluator based on json-logic-js.
 *
 * 用途（Purpose）：
 *   1. FlowConditionBranch.expression 条件分支评估
 *   2. FlowTransition.skipCondition 跳转条件评估
 *   3. 流程定义保存时的表达式格式校验
 *
 * 表达式格式（Expression format）：JSON Logic 标准
 *   示例: {">=": [{"var": "amount"}, 50000]}
 *   文档: https://jsonlogic.com/
 */

import { Injectable, Logger } from '@nestjs/common';
import * as jsonLogic from 'json-logic-js';

/** 表达式求值上下文（Evaluation context — variables for expression evaluation） */
export interface EvaluationContext {
  /** 业务变量（来自 FlowInstance.variables） */
  variables: Record<string, unknown>;
  /** 发起人 ID（Initiator user id） */
  initiatorId?: string;
  /** 租户 ID（Tenant id） */
  tenantId?: string;
}

/** 表达式输入类型（JSON Logic expression object） */
export type ExpressionInput = unknown;

/** 表达式校验结果（Validation result） */
export interface ValidationResult {
  /** 是否合法（Is the expression valid） */
  valid: boolean;
  /** 错误信息列表（Error messages if invalid） */
  errors: string[];
}

@Injectable()
export class ExpressionEvaluator {
  private readonly logger = new Logger(ExpressionEvaluator.name);

  /**
   * 评估条件表达式（Evaluate a JSON Logic expression）
   *
   * @param expression JSON Logic 格式条件表达式
   * @param context 求值上下文（业务变量）
   * @returns boolean 表示条件是否满足（true = condition satisfied）
   *
   * 设计要点（Design notes）：
   *   - 求值失败不抛异常，返回 false 并记录日志（Failure-tolerant）
   *   - 支持所有 JSON Logic 标准操作符（==, !=, >, >=, <, <=, and, or, !, if, var 等）
   */
  evaluate(expression: ExpressionInput, context: EvaluationContext): boolean {
    if (!expression || typeof expression !== 'object') {
      this.logger.warn(
        'Invalid expression format, returning false（表达式格式无效，返回 false）',
      );
      return false;
    }

    try {
      // json-logic-js 以 data 对象作为变量源（variables are the data object）
      const data = {
        ...context.variables,
        _initiatorId: context.initiatorId,
        _tenantId: context.tenantId,
      };
      const result = jsonLogic.apply(expression, data);
      return Boolean(result);
    } catch (error) {
      this.logger.error(
        'Expression evaluation failed（表达式求值失败）:', { stringify: JSON.stringify(expression), arg2: error instanceof Error ? error.stack : String(error) },
      );
      // 求值失败视为不满足（Evaluation failure = condition not met）
      return false;
    }
  }

  /**
   * 校验表达式格式是否合法（Validate expression syntax）
   * 用于流程定义保存阶段的预校验（Pre-validation when saving flow definitions）
   *
   * @param expression 待校验的表达式
   * @returns 校验结果（validation result with errors list）
   */
  validate(expression: ExpressionInput): ValidationResult {
    const errors: string[] = [];

    if (expression === null || expression === undefined) {
      errors.push('Expression cannot be null or undefined（表达式不能为空）');
      return { valid: false, errors };
    }

    if (typeof expression !== 'object') {
      errors.push(
        `Expression must be an object, got ${typeof expression}（表达式必须是对象类型）`,
      );
      return { valid: false, errors };
    }

    // 使用 json-logic 的内置检查（Use json-logic built-in check）
    if (!jsonLogic.is_logic(expression)) {
      errors.push(
        'Expression is not a valid JSON Logic rule（不是合法的 JSON Logic 规则）',
      );
      return { valid: false, errors };
    }

    return { valid: true, errors: [] };
  }

  /**
   * 批量评估条件分支（Evaluate condition branches in order）
   * 按 sortOrder 排序，返回第一个满足条件的 toNodeCode；都不满足则返回 default 分支
   *
   * @param branches 条件分支列表
   * @param context 求值上下文
   * @returns 目标节点编码（target node code）；无匹配时返回 null
   */
  evaluateBranches(
    branches: Array<{
      expression: unknown;
      toNodeCode: string;
      isDefault: boolean;
      sortOrder: number;
    }>,
    context: EvaluationContext,
  ): string | null {
    // 按 sortOrder 排序（Sort by priority）
    const sorted = [...branches].sort((a, b) => a.sortOrder - b.sortOrder);

    // 先评估非默认分支（Evaluate non-default branches first）
    for (const branch of sorted) {
      if (branch.isDefault) continue;
      if (this.evaluate(branch.expression, context)) {
        this.logger.debug(
          'Condition branch matched（条件分支命中）: toNodeCode=', { toNodeCode: branch.toNodeCode },
        );
        return branch.toNodeCode;
      }
    }

    // 所有条件不满足，走默认分支（Fallback to default branch）
    const defaultBranch = sorted.find((b) => b.isDefault);
    if (defaultBranch) {
      this.logger.debug(
        'Using default branch（使用默认分支）: toNodeCode=', { toNodeCode: defaultBranch.toNodeCode },
      );
      return defaultBranch.toNodeCode;
    }

    this.logger.warn(
      'No matching condition branch and no default（无匹配分支且无默认分支）',
    );
    return null;
  }
}
