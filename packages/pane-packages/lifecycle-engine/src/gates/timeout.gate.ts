import { Injectable, Logger } from '@nestjs/common';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * TIMEOUT 门控：到达时间阈值自动触发 — Phase 0 占位实现。
 *
 * 后续完整实现时应：注册延时任务（setTimeout / BullMQ delayed job）→ 返回
 * PENDING；定时器到期后调用 LifecycleService.completeGate 推进状态。
 */
@Injectable()
export class TimeoutGateExecutor implements GateExecutor {
  private readonly logger = new Logger(TimeoutGateExecutor.name);

  async execute(context: GateContext): Promise<GateResult> {
    this.logger.warn('TIMEOUT gate not fully implemented yet', {
      entityType: context.definition.entityType,
      entityId: context.entityId,
    });
    // Phase 0 占位：直接通过（后续实现时注册定时器并返回 PENDING）
    return { status: 'PASSED' };
  }
}
