import { Injectable, Logger } from '@nestjs/common';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * CONDITION 门控：基于 variables 执行条件表达式 — Phase 0 占位实现。
 *
 * 后续完整实现时应集成 json-logic / ExpressionEvaluator 解析 gate.config 中
 * 的条件表达式，按业务变量求值后返回 PASSED 或抛错。
 */
@Injectable()
export class ConditionGateExecutor implements GateExecutor {
  private readonly logger = new Logger(ConditionGateExecutor.name);

  async execute(context: GateContext): Promise<GateResult> {
    this.logger.debug('CONDITION gate evaluated (placeholder: always pass)', {
      entityType: context.definition.entityType,
      variables: context.variables,
    });
    // Phase 0 占位：条件门控直接通过
    return { status: 'PASSED' };
  }
}
