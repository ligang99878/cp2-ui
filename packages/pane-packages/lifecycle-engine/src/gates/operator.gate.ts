import { Injectable } from '@nestjs/common';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * OPERATOR 门控：操作人有权限即通过。
 *
 * 权限校验由 LifecycleService 在调用此 Gate 之前统一处理（基于
 * TransitionDefinition.permission），本 Gate 仅作为占位 PASSED 节点，
 * 保持「所有转换都经过 Gate」的统一执行链路。
 */
@Injectable()
export class OperatorGateExecutor implements GateExecutor {
  async execute(context: GateContext): Promise<GateResult> {
    void context; // 接口签名占位（kept for interface contract）
    return { status: 'PASSED' };
  }
}
