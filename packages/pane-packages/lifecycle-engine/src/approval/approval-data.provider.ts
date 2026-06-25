import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type WorkflowProvider,
  type StartApprovalParams,
  type StartApprovalResult,
  type ApprovalStatusResult,
} from '../contracts/workflow.provider';
import { PrismaService } from '@pane/server-core';
import { EngineService } from './engine/engine.service';

/**
 * Workflow Data Provider — 跨域契约实现
 * Cross-domain contract implementation for the workflow domain.
 *
 * 暴露给其他业务域（MDM / OMS / WMS / PMS / FMS / IAM ...）使用：
 *   - startApproval：发起审批 → 委托 EngineService.startProcess
 *   - getApprovalStatus：查询审批状态 → 直接读 FlowInstance
 *
 * (Delegates startApproval to the EngineService and reads FlowInstance for status queries.)
 */
@Injectable()
export class WorkflowDataProvider implements WorkflowProvider {
  constructor(
    @Inject(EngineService)
    private readonly engine: EngineService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * 发起审批（WorkflowProvider 契约方法）
   * Start an approval — delegates to EngineService.startProcess.
   */
  async startApproval(
    tenantId: string,
    params: StartApprovalParams,
  ): Promise<StartApprovalResult> {
    const result = await this.engine.startProcess({
      tenantId,
      flowCode: params.flowCode,
      businessType: params.businessType,
      businessId: params.businessId,
      initiatorId: params.initiatorId,
      variables: params.variables ?? {},
    });
    return { instanceId: result.instanceId };
  }

  /**
   * 查询审批状态（WorkflowProvider 契约方法）
   *
   * @param tenantId 租户 ID
   * @param businessType 业务类型（ITEM / BOM / ORDER / LEAVE / EXPENSE ...）
   * @param businessId 业务单据 ID
   */
  async getApprovalStatus(
    tenantId: string,
    businessType: string,
    businessId: string,
  ): Promise<ApprovalStatusResult> {
    // 取该业务单据的最新流程实例（startedAt 倒序）
    // (Pick the latest flow instance by startedAt for the given business document.)
    const instance = await this.prisma.flowInstance.findFirst({
      where: { tenantId, businessType, businessId },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        status: true,
        currentNodeCode: true,
        modelSnapshot: true,
      },
    });
    if (!instance) {
      throw new NotFoundException(
        `未找到业务单据对应的审批实例（No flow instance for business document）: tenantId=${tenantId} businessType=${businessType} businessId=${businessId}`,
      );
    }

    // 从 modelSnapshot 中解析当前节点名称（Resolve currentNodeName from snapshot）
    let currentNodeName: string | null = null;
    if (
      instance.currentNodeCode &&
      instance.modelSnapshot &&
      typeof instance.modelSnapshot === 'object' &&
      !Array.isArray(instance.modelSnapshot)
    ) {
      const snapshot = instance.modelSnapshot as Record<string, unknown>;
      const nodes = Array.isArray(snapshot.nodes) ? snapshot.nodes : [];
      const node = nodes.find(
        (n): n is { nodeCode: string; nodeName: string } =>
          typeof n === 'object' &&
          n !== null &&
          (n as Record<string, unknown>).nodeCode === instance.currentNodeCode,
      );
      currentNodeName = node?.nodeName ?? null;
    }

    return {
      instanceId: instance.id,
      status: instance.status,
      currentNodeCode: instance.currentNodeCode,
      currentNodeName,
    };
  }
}
