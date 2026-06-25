/**
 * LifecycleWorkflowListener — 统一的 Workflow 事件监听器。
 *
 * 替代各域独立的 Listener（如 OaWorkflowListener / MdmWorkflowListener），
 * 通过 LifecycleRegistry 判定 businessType 是否归 Lifecycle SDK 管理，
 * 命中则调用 LifecycleService.completeGate 推进状态机；
 * 未命中则放行，保留向后兼容（既有 Listener 继续监听其专属 businessType）。
 *
 * 容错策略：监听器异常不得阻塞 workflow 主流程，捕获后只记录 error 日志。
 */
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { WORKFLOW_EVENTS, type WorkflowEventPayload } from './contracts/workflow.provider';
import { LifecycleService } from './lifecycle.service';
import { LifecycleRegistry } from './lifecycle-registry';

@Injectable()
export class LifecycleWorkflowListener {
  private readonly logger = new Logger(LifecycleWorkflowListener.name);

  constructor(
    private readonly lifecycleService: LifecycleService,
    private readonly registry: LifecycleRegistry,
  ) {}

  /** 审批通过 → 推进对应 AUTO transition（trigger = APPROVED） */
  @OnEvent(WORKFLOW_EVENTS.APPROVAL_COMPLETED)
  async handleApprovalCompleted(payload: WorkflowEventPayload): Promise<void> {
    if (!this.registry.has(payload.businessType)) return;

    try {
      await this.lifecycleService.completeGate({
        entityType: payload.businessType,
        entityId: payload.businessId,
        tenantId: payload.tenantId,
        gateResult: 'APPROVED',
        operatorId: payload.operatorId,
        comment: payload.comment,
      });
    } catch (error) {
      this.logger.error('Failed to complete APPROVED gate', {
        entityType: payload.businessType,
        entityId: payload.businessId,
        instanceId: payload.instanceId,
        error: error instanceof Error ? error.stack : String(error),
      });
    }
  }

  /** 审批驳回 → 推进对应 AUTO transition（trigger = REJECTED） */
  @OnEvent(WORKFLOW_EVENTS.APPROVAL_REJECTED)
  async handleApprovalRejected(payload: WorkflowEventPayload): Promise<void> {
    if (!this.registry.has(payload.businessType)) return;

    try {
      await this.lifecycleService.completeGate({
        entityType: payload.businessType,
        entityId: payload.businessId,
        tenantId: payload.tenantId,
        gateResult: 'REJECTED',
        operatorId: payload.operatorId,
        comment: payload.comment,
      });
    } catch (error) {
      this.logger.error('Failed to complete REJECTED gate', {
        entityType: payload.businessType,
        entityId: payload.businessId,
        instanceId: payload.instanceId,
        error: error instanceof Error ? error.stack : String(error),
      });
    }
  }
}
