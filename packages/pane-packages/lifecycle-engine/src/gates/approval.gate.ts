import { Inject, Injectable, Logger } from '@nestjs/common';
import { WORKFLOW_PROVIDER, WorkflowProvider } from '../contracts/workflow.provider';
import type {
  GateExecutor,
  GateContext,
  GateResult,
} from './gate-executor.interface';

/**
 * APPROVAL 门控：调用 WorkflowProvider 发起审批，返回 PENDING 等待异步回调。
 *
 * 审批完成后由 LifecycleWorkflowListener 监听 WORKFLOW_EVENTS.APPROVAL_COMPLETED /
 * APPROVAL_REJECTED，再调用 LifecycleService.completeGate 推进状态。
 */
@Injectable()
export class ApprovalGateExecutor implements GateExecutor {
  private readonly logger = new Logger(ApprovalGateExecutor.name);

  constructor(
    @Inject(WORKFLOW_PROVIDER) private readonly workflow: WorkflowProvider,
  ) {}

  async execute(context: GateContext): Promise<GateResult> {
    // flowCode 优先级：variables > gate.config > entityType.toLowerCase()
    const configuredFlowCode =
      typeof context.variables?.flowCode === 'string'
        ? (context.variables.flowCode as string)
        : typeof context.gate.config?.flowCode === 'string'
          ? (context.gate.config.flowCode as string)
          : undefined;
    const flowCode =
      configuredFlowCode ?? context.definition.entityType.toLowerCase();

    const { instanceId } = await this.workflow.startApproval(context.tenantId, {
      flowCode,
      businessType: context.definition.entityType,
      businessId: context.entityId,
      initiatorId: context.operatorId,
      variables: context.variables ?? {},
    });

    this.logger.log('Approval started', {
      entityType: context.definition.entityType,
      entityId: context.entityId,
      flowInstanceId: instanceId,
    });

    return { status: 'PENDING', flowInstanceId: instanceId };
  }
}
