import { Injectable, NotImplementedException } from '@nestjs/common';
import { PrismaService } from '@pane/server-core';

/**
 * Histories Service — 审批历史服务（骨架）
 *
 * FlowHistory 是只读、不可变的审计日志，仅提供查询能力。
 */
@Injectable()
export class HistoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取指定流程实例的完整审批历史（按 createdAt 升序）
   * @param instanceId FlowInstance.id
   */
  async findByInstanceId(instanceId: string): Promise<unknown> {
    void instanceId; // TODO: Phase 1 实现后会使用
    void this.prisma;
    // TODO: 查询 FlowHistory where instanceId = ?；按 createdAt asc；附带操作人姓名（IAM 跨域查询）
    throw new NotImplementedException('HistoriesService.findByInstanceId 尚未实现');
  }
}
