import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  HttpCode,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Permissions } from '@pane/server-core';
import { TasksService } from './tasks.service';
import {
  type ApproveTaskDto,
  type DelegateTaskDto,
  type RejectTaskDto,
} from './dto/handle-task.dto';

/** 当前用户上下文（由全局 IamTokenAuthGuard / JwtAuthGuard 注入） */
interface CurrentUserPayload {
  id: string;
  tenantId?: string;
  username?: string;
  roles?: string[];
}

/**
 * Tasks Controller — 审批待办路由
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   GET  /mdm/workflow/tasks/my-pending   我的待审批
 *   GET  /mdm/workflow/tasks/my-completed 我的已审批
 *   GET  /mdm/workflow/tasks/my-initiated 我发起的审批
 *   POST /mdm/workflow/task-approve/:id   通过
 *   POST /mdm/workflow/task-reject/:id    驳回
 *   POST /mdm/workflow/task-delegate/:id  转办
 */
@ApiTags('工作流-审批待办')
@ApiBearerAuth()
@Controller('workflow')
export class TasksController {
  constructor(private readonly service: TasksService) {}

  // ─── 列表查询 ─────────────────────────────────────────────────

  @Get('tasks/my-pending')
  @ApiOperation({ summary: '我的待审批列表' })
  @Permissions('workflow:task:read')
  myPending(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: Record<string, unknown>,
  ): Promise<unknown> {
    return this.service.findMyPending(user.id, query);
  }

  @Get('tasks/my-completed')
  @ApiOperation({ summary: '我的已审批列表' })
  @Permissions('workflow:task:read')
  myCompleted(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: Record<string, unknown>,
  ): Promise<unknown> {
    return this.service.findMyCompleted(user.id, query);
  }

  @Get('tasks/my-initiated')
  @ApiOperation({ summary: '我发起的审批列表' })
  @Permissions('workflow:task:read')
  myInitiated(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: Record<string, unknown>,
  ): Promise<unknown> {
    return this.service.findMyInitiated(user.id, query);
  }

  // ─── 审批动作 ─────────────────────────────────────────────────

  @HttpCode(201)
  @Post('task-approve/:id')
  @ApiOperation({ summary: '通过审批任务' })
  @Permissions('workflow:task:approve')
  approve(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ApproveTaskDto,
  ): Promise<unknown> {
    return this.service.approve(id, user.id, dto);
  }

  @HttpCode(201)
  @Post('task-reject/:id')
  @ApiOperation({ summary: '驳回审批任务' })
  @Permissions('workflow:task:reject')
  reject(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: RejectTaskDto,
  ): Promise<unknown> {
    return this.service.reject(id, user.id, dto);
  }

  @HttpCode(201)
  @Post('task-delegate/:id')
  @ApiOperation({ summary: '转办审批任务' })
  @Permissions('workflow:task:delegate')
  delegate(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: DelegateTaskDto,
  ): Promise<unknown> {
    return this.service.delegate(id, user.id, dto);
  }
}
