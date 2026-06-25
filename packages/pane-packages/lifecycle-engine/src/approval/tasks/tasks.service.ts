import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';
import type { FlowInstance } from '@prisma/client';
import { EngineService } from '../engine/engine.service';
import type { HandleTaskDto } from './dto/handle-task.dto';


const 审批任务不存在或无权操作 = '审批任务不存在或无权操作';
/**
 * Tasks Service — 审批待办服务
 *
 * 关注审批人视角：
 *   - 我的待审批 / 已审批 / 我发起
 *   - 通过 / 驳回 / 转办
 *
 * 状态机推进委托给 EngineService.handleApproval。
 */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: EngineService,
  ) {}

  /**
   * 我的待审批列表（FlowTask.status = PENDING）
   * @param operatorId 当前操作人 ID（由 controller 注入）
   * @param query 分页 + 关键词（预留，后续将使用）
   */
  async findMyPending(operatorId: string, query: Record<string, unknown>) {
    void query; // 预留查询参数（placeholder for future filters）
    // tenantId 由 PrismaService 租户隔离代理自动注入，无需手动传入
    const tasks = await this.prisma.flowTask.findMany({
      where: {
        assigneeId: operatorId,
        status: 'PENDING',
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    // 批量查关联的 FlowInstance 获取业务摘要
    const instanceIds = [...new Set(tasks.map((t: { instanceId: string }) => t.instanceId))];
    const instances = instanceIds.length
      ? await this.prisma.flowInstance.findMany({
          where: { id: { in: instanceIds } },
          select: { id: true, businessType: true, businessId: true, flowCode: true, initiatorId: true, startedAt: true },
          take: instanceIds.length,
        })
      : [];
    const instanceMap = new Map(instances.map((i: { id: string; businessType: string; businessId: string; flowCode: string; initiatorId: string; startedAt: Date }) => [i.id, i]));

    return tasks.map((t: { instanceId: string } & Record<string, unknown>) => ({
      ...t,
      instance: instanceMap.get(t.instanceId) || null,
    }));
  }

  /**
   * 我的已审批列表（status ∈ APPROVED / REJECTED / DELEGATED）
   */
  async findMyCompleted(operatorId: string, query: Record<string, unknown>) {
    void query; // 预留查询参数（placeholder for future filters）
    // tenantId 由 PrismaService 租户隔离代理自动注入，无需手动传入
    const tasks = await this.prisma.flowTask.findMany({
      where: {
        assigneeId: operatorId,
        status: { in: ['APPROVED', 'REJECTED', 'DELEGATED'] },
      },
      orderBy: { actionAt: 'desc' },
      take: 50,
    });

    const instanceIds = [...new Set(tasks.map((t: { instanceId: string }) => t.instanceId))];
    const instances = instanceIds.length
      ? await this.prisma.flowInstance.findMany({
          where: { id: { in: instanceIds } },
          select: { id: true, businessType: true, businessId: true, flowCode: true, initiatorId: true, startedAt: true },
          take: instanceIds.length,
        })
      : [];
    const instanceMap = new Map(instances.map((i: { id: string; businessType: string; businessId: string; flowCode: string; initiatorId: string; startedAt: Date }) => [i.id, i]));

    return tasks.map((t: { instanceId: string } & Record<string, unknown>) => ({
      ...t,
      instance: instanceMap.get(t.instanceId) || null,
    }));
  }

  /**
   * 我发起的审批（FlowInstance.initiatorId = operatorId）
   */
  async findMyInitiated(operatorId: string, query: Record<string, unknown>): Promise<FlowInstance[]> {
    void query; // 预留查询参数（placeholder for future filters）
    // tenantId 由 PrismaService 租户隔离代理自动注入，无需手动传入
    return this.prisma.flowInstance.findMany({
      where: {
        initiatorId: operatorId,
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
  }

  /**
   * 通过审批
   */
  async approve(taskId: string, operatorId: string, dto: HandleTaskDto) {
    const task = await this.prisma.flowTask.findUnique({ where: { id: taskId } });
    if (!task || task.assigneeId !== operatorId) {
      throw new NotFoundException(审批任务不存在或无权操作);
    }
    return this.engine.handleApproval({
      taskId,
      action: 'APPROVE',
      operatorId,
      comment: dto.comment,
    });
  }

  /**
   * 驳回审批
   */
  async reject(taskId: string, operatorId: string, dto: HandleTaskDto) {
    const task = await this.prisma.flowTask.findUnique({ where: { id: taskId } });
    if (!task || task.assigneeId !== operatorId) {
      throw new NotFoundException(审批任务不存在或无权操作);
    }
    return this.engine.handleApproval({
      taskId,
      action: 'REJECT',
      operatorId,
      comment: dto.comment,
    });
  }

  /**
   * 转办审批
   */
  async delegate(taskId: string, operatorId: string, dto: HandleTaskDto) {
    const task = await this.prisma.flowTask.findUnique({ where: { id: taskId } });
    if (!task || task.assigneeId !== operatorId) {
      throw new NotFoundException(审批任务不存在或无权操作);
    }
    return this.engine.handleApproval({
      taskId,
      action: 'DELEGATE',
      operatorId,
      comment: dto.comment,
      delegateTo: dto.delegateTo,
    });
  }
}
