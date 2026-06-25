import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@pane/server-core';
import { HistoriesService } from './histories.service';

/**
 * Histories Controller — 审批历史路由
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   GET /mdm/workflow/histories/:instanceId  指定实例的审批历史
 */
@ApiTags('工作流-审批历史')
@ApiBearerAuth()
@Controller('workflow/histories')
export class HistoriesController {
  constructor(private readonly service: HistoriesService) {}

  @Get(':instanceId')
  @ApiOperation({ summary: '获取流程实例的审批历史（含每一步动作 / 操作人 / 意见）' })
  @Permissions('workflow:history:read')
  findByInstance(@Param('instanceId') instanceId: string): Promise<unknown> {
    return this.service.findByInstanceId(instanceId);
  }
}
