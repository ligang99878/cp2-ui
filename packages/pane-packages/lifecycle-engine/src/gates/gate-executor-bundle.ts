import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { OperatorGateExecutor } from './operator.gate';
import { ApprovalGateExecutor } from './approval.gate';
import { AutoGateExecutor } from './auto.gate';
import { SystemGateExecutor } from './system.gate';
import { TimeoutGateExecutor } from './timeout.gate';
import { ConditionGateExecutor } from './condition.gate';
import type { GateExecutor } from './gate-executor.interface';
import { LifecycleRegistry } from '../lifecycle-registry';

/**
 * Gate 执行器注册表 — 通过 ModuleRef 聚合所有 Gate 执行器 + Registry。
 * 减少 LifecycleService 构造参数数量，符合 max-params 规则。
 */
@Injectable()
export class GateExecutorBundle {
  readonly executors: Record<string, GateExecutor>;
  readonly registry: LifecycleRegistry;

  constructor(ref: ModuleRef) {
    this.registry = ref.get(LifecycleRegistry);
    this.executors = {
      OPERATOR: ref.get(OperatorGateExecutor),
      APPROVAL: ref.get(ApprovalGateExecutor),
      AUTO: ref.get(AutoGateExecutor),
      SYSTEM: ref.get(SystemGateExecutor),
      TIMEOUT: ref.get(TimeoutGateExecutor),
      CONDITION: ref.get(ConditionGateExecutor),
    };
  }
}
