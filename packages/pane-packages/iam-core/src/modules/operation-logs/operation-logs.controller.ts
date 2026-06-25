import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { OperationLogsService } from './operation-logs.service';
import { OperationLogQueryDto } from './dto/operation-log-query.dto';
import { Permissions, SkipTenantGuard } from '@pane/server-core';
import { PERMISSIONS } from '../../shared';

@ApiTags('Operation Logs')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('operation-logs')
export class OperationLogsController {
  constructor(private readonly service: OperationLogsService) {}

  @Get()
  @ApiOperation({ summary: '查询操作日志列表', description: '分页查询操作日志，支持按操作类型、模块、目标类型等筛选' })
  @ApiResponse({ status: 200, description: '成功返回操作日志列表' })
  @Permissions(PERMISSIONS.OPERATION_LOG_READ)
  findAll(@Query() query: OperationLogQueryDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '查询操作日志详情', description: '根据 ID 查询单条操作日志' })
  @ApiParam({ name: 'id', description: '操作日志 ID' })
  @ApiResponse({ status: 200, description: '成功返回操作日志详情' })
  @Permissions(PERMISSIONS.OPERATION_LOG_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
