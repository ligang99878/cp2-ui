import { Injectable, Logger } from '@nestjs/common';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * SYSTEM 门控：等待外部系统事件（如支付回调） — Phase 0 占位实现。
 *
 * 后续完整实现时应：注册回调监听 → 返回 PENDING；外部事件到达后调用
 * LifecycleService.completeGate 推进状态。
 */
@Injectable()
export class SystemGateExecutor implements GateExecutor {
  private readonly logger = new Logger(SystemGateExecutor.name);

  async execute(context: GateContext): Promise<GateResult> {
    this.logger.warn('SYSTEM gate not fully implemented yet', {
      entityType: context.definition.entityType,
      entityId: context.entityId,
    });
    // Phase 0 占位：直接通过（后续实现时改为 PENDING）
    return { status: 'PASSED' };
  }
}
