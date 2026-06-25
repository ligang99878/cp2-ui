import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@pane/server-core';
import { WorkflowConfigGuard } from '../common/guards/workflow-config.guard';
import { DefinitionsService } from './definitions.service';
import { type CloneDefinitionDto } from './dto/clone-definition.dto';
import { type CreateDefinitionDto } from './dto/create-definition.dto';
import { type PublishDefinitionDto } from './dto/publish-definition.dto';
import { type UpdateDefinitionDto } from './dto/update-definition.dto';

/**
 * Definitions Controller — 流程定义路由
 * Routes for FlowDefinition CRUD + publish + clone.
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   POST   /mdm/workflow-definitions             创建（需 WorkflowConfigGuard）
 *   GET    /mdm/workflow-definitions             列表
 *   GET    /mdm/workflow-definitions/:id         详情
 *   PATCH  /mdm/workflow-definitions/:id         更新（需 WorkflowConfigGuard）
 *   DELETE /mdm/workflow-definitions/:id         软删除（需 WorkflowConfigGuard）
 *   POST   /mdm/workflow-definitions/:id/publish 发布（需 WorkflowConfigGuard）
 *   POST   /mdm/workflow-definitions/:id/clone   从平台模板克隆（需 WorkflowConfigGuard）
 *
 * 路由深度说明：
 *   使用连字符前缀 `workflow-definitions`（替代原 `workflow/definitions` 两段）保持深度 ≤ 3。
 *   (Using hyphenated controller prefix to keep route nesting depth ≤ 3.)
 */
@ApiTags('工作流-流程定义')
@ApiBearerAuth()
@Controller('workflow-definitions')
export class DefinitionsController {
  private readonly logger = new Logger(DefinitionsController.name);

  constructor(private readonly service: DefinitionsService) {}

  // ─── 列表 / 创建 ─────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: '列表查询（含平台模板 + 本租户定义）' })
  @Permissions('workflow:definition:read')
  list(@Query() query: Record<string, unknown>): Promise<unknown> {
    return this.service.findAll(query);
  }

  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建流程定义（DRAFT 状态）' })
  @UseGuards(WorkflowConfigGuard)
  @Permissions('workflow:definition:create')
  create(@Body() dto: CreateDefinitionDto): Promise<unknown> {
    return this.service.create(dto);
  }

  // ─── 单条操作 ─────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: '获取流程定义详情' })
  @Permissions('workflow:definition:read')
  findOne(@Param('id') id: string): Promise<unknown> {
    return this.service.findById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新流程定义（仅 DRAFT 状态）' })
  @UseGuards(WorkflowConfigGuard)
  @Permissions('workflow:definition:update')
  update(@Param('id') id: string, @Body() dto: UpdateDefinitionDto): Promise<unknown> {
    return this.service.update(id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: '软删除流程定义' })
  @UseGuards(WorkflowConfigGuard)
  @Permissions('workflow:definition:delete')
  remove(@Param('id') id: string): Promise<void> {
    return this.service.remove(id);
  }

  // ─── 生命周期动作 ─────────────────────────────────────────────────

  @HttpCode(201)
  @Post(':id/publish')
  @ApiOperation({ summary: '发布流程定义（DRAFT → PUBLISHED）' })
  @UseGuards(WorkflowConfigGuard)
  @Permissions('workflow:definition:publish')
  publish(@Param('id') id: string, @Body() body: PublishDefinitionDto): Promise<unknown> {
    if (body.comment) {
      this.logger.log('publish with comment', { id, comment: body.comment });
    }
    return this.service.publish(id);
  }

  @HttpCode(201)
  @Post(':id/clone')
  @ApiOperation({ summary: '从平台模板克隆为本租户的草稿' })
  @UseGuards(WorkflowConfigGuard)
  @Permissions('workflow:definition:create')
  clone(@Param('id') id: string, @Body() body: CloneDefinitionDto): Promise<unknown> {
    return this.service.cloneFromTemplate(id, body.name);
  }
}
