/**
 * LifecycleController — 生命周期 HTTP 入口。
 *
 * 提供给前端的五个 REST 接口：
 *   1. GET  /lifecycle/definitions                    — 获取所有已注册的生命周期定义
 *   2. GET  /lifecycle/definitions/:entityType        — 按 entityType 获取单个生命周期定义
 *   3. GET  /lifecycle/transitions?entityType=&entityId= — 查询当前可执行操作列表
 *   4. POST /lifecycle/transition                        — 执行状态转换（entityType/entityId 在 body 中）
 *   5. GET  /lifecycle/history?entityType=&entityId=    — 查询状态变更历史（Phase 1 实现）
 *
 * 路由深度说明：
 *   将 entityType / entityId 匹配介质从路径参数改为查询参数，使所有端点深度 ≤ 3。
 *   (Entity context moved to query/body params to keep route nesting depth ≤ 3.)
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@pane/server-core';
import { LifecycleService } from './lifecycle.service';
import { LifecycleRegistry } from './lifecycle-registry';
import type { LifecycleDefinition } from '@pane-mdg/shared';
import type {
  AvailableTransition,
  TransitionResult,
} from './lifecycle-definition.interface';

/** 执行转换请求体 */
interface ExecuteTransitionDto {
  /** 实体类型（如 ITEM / BOM） */
  entityType: string;
  /** 实体 ID */
  entityId: string;
  trigger: string;
  variables?: Record<string, unknown>;
}

/** 历史记录响应载荷（Phase 1 完善字段） */
interface LifecycleHistoryItem {
  eventId: string;
  trigger: string;
  fromStatus: string;
  toStatus: string;
  gate: string;
  operatorId: string | null;
  comment: string | null;
  createdAt: string;
}

@Controller('lifecycle')
export class LifecycleController {
  private readonly logger = new Logger(LifecycleController.name);

  constructor(
    private readonly lifecycleService: LifecycleService,
    private readonly registry: LifecycleRegistry,
  ) {}

  /** 获取所有已注册的生命周期定义 */
  @Get('definitions')
  getAllDefinitions(): { data: LifecycleDefinition[] } {
    return { data: this.registry.getAll() };
  }

  /** 按 entityType 获取单个生命周期定义 */
  @Get('definitions/:entityType')
  getDefinitionByType(
    @Param('entityType') entityType: string,
  ): { data: LifecycleDefinition } {
    const definition = this.registry.get(entityType);
    if (!definition) {
      throw new NotFoundException(`未注册的实体类型: ${entityType}`);
    }
    return { data: definition };
  }

  /** 查询实体当前可执行的操作列表 */
  @Get('transitions')
  async getTransitions(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
    @CurrentUser() user: { id: string },
  ): Promise<{ data: AvailableTransition[] }> {
    const definition = this.registry.get(entityType);
    if (!definition) {
      return { data: [] };
    }
    const currentStatus = await this.lifecycleService.getEntityStatus(
      definition,
      entityId,
    );
    const transitions = await this.lifecycleService.getAvailableTransitions({
      definition,
      entityId,
      currentStatus,
      operatorId: user.id,
    });
    return { data: transitions };
  }

  /** 执行状态转换 */
  @Post('transition')
  @HttpCode(HttpStatus.OK)
  async executeTransition(
    @Body() body: ExecuteTransitionDto,
    @CurrentUser() user: { id: string },
  ): Promise<TransitionResult> {
    const definition = this.registry.get(body.entityType);
    if (!definition) {
      throw new NotFoundException(`未注册的实体类型: ${body.entityType}`);
    }
    return this.lifecycleService.transition({
      definition,
      entityId: body.entityId,
      trigger: body.trigger,
      operatorId: user.id,
      variables: body.variables,
    });
  }

  /**
   * 查询状态变更历史。
   *
   * Phase 0 占位：返回空数组。Phase 1 通过专用 LifecycleHistoryService 读取
   * LifecycleEvent 表，避免 Controller 直接持有 PrismaService（违反
   * @mdm/no-prisma-in-controllers 规则）。
   */
  @Get('history')
  async getHistory(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ): Promise<{ data: LifecycleHistoryItem[] }> {
    // Phase 0 占位：记录查询参数（Phase 1 将直接查询 LifecycleEvent 表）
    // (Phase 0 placeholder: log params; Phase 1 will query LifecycleEvent table.)
    this.logger.debug(
      'getHistory 请求占位（Phase 0 placeholder）',
      { entityType, entityId },
    );
    return { data: [] };
  }
}
