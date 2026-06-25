import { Injectable } from '@nestjs/common';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * AUTO 门控：无条件自动通过。
 *
 * 典型用途：审批回调（APPROVED / REJECTED）触发的后置状态变更，
 * 由系统驱动而非操作人发起。
 */
@Injectable()
export class AutoGateExecutor implements GateExecutor {
  async execute(context: GateContext): Promise<GateResult> {
    void context; // 接口签名占位（kept for interface contract）
    return { status: 'PASSED' };
  }
}
