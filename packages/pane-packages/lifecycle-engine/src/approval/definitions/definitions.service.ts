import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService, TenantContextService } from '@pane/server-core';
import type { Prisma } from '@prisma/client';
import { ulid } from 'ulid';
import {
  FlowDefinitionStatus,
  FlowScope,
} from '../common/constants';
import type { CreateDefinitionDto } from './dto/create-definition.dto';
import type { UpdateDefinitionDto } from './dto/update-definition.dto';
import { DefinitionsCrud } from './definitions-crud.helper';

/**
 * Definitions Service — 流程定义服务
 * Flow definition service — full lifecycle: list / get / create / update / remove / publish / clone.
 *
 * 当前实现仅写入 FlowDefinition 主表（modelJson 整体存储），
 * 镜像表 FlowNode / FlowTransition / FlowApproverConfig / FlowConditionBranch 的拆分写入
 * 由后续 Task 接入 DomainCrudService 后补齐。
 *
 * (Currently writes the FlowDefinition aggregate only; mirror tables will be added later.)
 *
 * TODO: 接入 DomainCrudService（参考 mandatory/backend/service-write-gateway）。
 */
@Injectable()
export class DefinitionsService {
  private readonly logger = new Logger(DefinitionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly definitionsCrud: DefinitionsCrud,
  ) {}

  /**
   * 列表查询 —— 当前租户的流程定义 + 平台模板（PLATFORM scope）合并展示
   * List — current-tenant definitions + platform templates.
   */
  async findAll(query: Record<string, unknown>): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const where = this.buildListWhere(tenantId, query);
    const items = await this.prisma.flowDefinition.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { version: 'desc' }],
    });
    return { items, total: items.length };
  }

  /**
   * 列表过滤条件构建（Build WHERE clause for list query）
   */
  private buildListWhere(
    tenantId: string,
    query: Record<string, unknown>,
  ): Prisma.FlowDefinitionWhereInput {
    const baseFilters = this.buildBaseFilters(query);
    return {
      AND: [
        baseFilters,
        {
          OR: [
            // 当前租户自己的定义（Tenant's own definitions）
            { tenantId, scope: FlowScope.TENANT },
            // 平台模板（任何租户都可见 / Platform templates — visible to every tenant）
            { tenantId: 'PLATFORM', scope: FlowScope.PLATFORM },
          ],
        },
      ],
    };
  }

  /**
   * 从 query 中解析 keyword 字符串（Extract and trim keyword from query）
   */
  private extractKeyword(query: Record<string, unknown>): string | undefined {
    return typeof query?.keyword === 'string' && query.keyword.trim()
      ? query.keyword.trim()
      : undefined;
  }

  /**
   * 构建基础过滤器（Build base filters from query params）
   */
  private buildBaseFilters(query: Record<string, unknown>): Prisma.FlowDefinitionWhereInput {
    const status = typeof query?.status === 'string' ? query.status : undefined;
    const businessType =
      typeof query?.businessType === 'string' ? query.businessType : undefined;
    const keyword = this.extractKeyword(query);

    return {
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(businessType ? { businessType } : {}),
      ...(keyword ? this.buildKeywordFilter(keyword) : {}),
    };
  }

  /**
   * 构建关键词模糊匹配过滤（Build keyword OR filter for code and name）
   */
  private buildKeywordFilter(keyword: string): Pick<Prisma.FlowDefinitionWhereInput, 'OR'> {
    return {
      OR: [
        { flowCode: { contains: keyword } },
        { name: { contains: keyword } },
      ],
    };
  }

  /**
   * 详情 —— 含节点 / 跳转（直接从 modelJson 拆出，避免镜像表不一致）
   * Detail — return the definition with parsed snapshot for the designer.
   */
  async findById(id: string): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const def = await this.prisma.flowDefinition.findFirst({
      where: { id, deletedAt: null },
    });
    if (!def) {
      throw new NotFoundException(
        `流程定义不存在（Flow definition not found）: ${id}`,
      );
    }
    // 平台模板对所有租户可见；TENANT scope 仅本租户可见
    // (Platform template — visible to every tenant; TENANT scope — owner-only.)
    if (def.scope === FlowScope.TENANT && def.tenantId !== tenantId) {
      throw new ForbiddenException(
        '该流程定义不属于当前租户（Definition not owned by current tenant）',
      );
    }
    return def;
  }

  /**
   * 创建流程定义（DRAFT 状态）
   * Create a flow definition in DRAFT status.
   */
  async create(dto: CreateDefinitionDto): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const id = ulid();

    // TODO: 迁移至 DomainCrudService —— 过渡期方案
    // (Transitional — migrate to DomainCrudService once gateway is ready.)
    const created = await this.definitionsCrud.createFlowDefinition({
      data: {
        id,
        tenantId,
        flowCode: dto.flowCode,
        name: dto.name,
        description: dto.description ?? null,
        scope: dto.scope ?? FlowScope.TENANT,
        sourceTemplateId: dto.sourceTemplateId ?? null,
        businessType: dto.businessType,
        version: 1,
        status: FlowDefinitionStatus.DRAFT,
        modelJson: dto.modelJson as Prisma.InputJsonValue,
        designerJson: (dto.designerJson ?? null) as Prisma.InputJsonValue,
        formConfig: (dto.formConfig ?? null) as Prisma.InputJsonValue,
        callbackConfig: (dto.callbackConfig ?? null) as Prisma.InputJsonValue,
      },
    });
    return created;
  }

  /**
   * 整体覆盖更新（仅 DRAFT 状态允许）
   * Overwrite update — only allowed when status = DRAFT.
   */
  async update(id: string, dto: UpdateDefinitionDto): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const existing = await this.prisma.flowDefinition.findFirst({
      where: { id, deletedAt: null },
    });
    this.assertUpdateEligible(existing, tenantId, id);
    const data = this.buildUpdateData(dto);
    // TODO: 迁移至 DomainCrudService —— 过渡期方案
    const updated = await this.prisma.flowDefinition.update({
      where: { id },
      data,
    });
    return updated;
  }

  /**
   * 更新前权限与状态校验（Validate ownership and status before update）
   */
  private assertUpdateEligible(
    existing: { tenantId: string; scope: string; status: string } | null,
    tenantId: string,
    id: string,
  ): void {
    if (!existing) {
      throw new NotFoundException(
        `流程定义不存在（Flow definition not found）: ${id}`,
      );
    }
    if (existing.tenantId !== tenantId || existing.scope !== FlowScope.TENANT) {
      throw new ForbiddenException(
        '仅租户自有的流程定义可编辑（Only TENANT-scoped definitions can be edited）',
      );
    }
    if (existing.status !== FlowDefinitionStatus.DRAFT) {
      throw new BadRequestException(
        '仅 DRAFT 状态的流程定义可编辑（Only DRAFT definitions can be edited）',
      );
    }
  }

  /**
   * 从 DTO 构建更新字段集合（Build update data object from DTO — only set provided fields）
   */
  private buildUpdateData(dto: UpdateDefinitionDto): Prisma.FlowDefinitionUpdateInput {
    const data: Prisma.FlowDefinitionUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.businessType !== undefined) data.businessType = dto.businessType;
    if (dto.modelJson !== undefined) {
      data.modelJson = dto.modelJson as Prisma.InputJsonValue;
    }
    if (dto.designerJson !== undefined) {
      data.designerJson = dto.designerJson as Prisma.InputJsonValue;
    }
    if (dto.formConfig !== undefined) {
      data.formConfig = dto.formConfig as Prisma.InputJsonValue;
    }
    if (dto.callbackConfig !== undefined) {
      data.callbackConfig = dto.callbackConfig as Prisma.InputJsonValue;
    }
    return data;
  }

  /**
   * 软删除（仅 DRAFT / ARCHIVED 允许）
   * Soft delete — only DRAFT or ARCHIVED definitions can be removed.
   */
  async remove(id: string): Promise<void> {
    const tenantId = this.requireTenantId();
    const existing = await this.prisma.flowDefinition.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      // 幂等：未找到视为已删除
      // (Idempotent — treat missing record as already removed.)
      return;
    }
    if (existing.tenantId !== tenantId || existing.scope !== FlowScope.TENANT) {
      throw new ForbiddenException(
        '仅租户自有的流程定义可删除（Only TENANT-scoped definitions can be removed）',
      );
    }
    if (existing.status === FlowDefinitionStatus.PUBLISHED) {
      throw new BadRequestException(
        '已发布的流程定义需先归档再删除（Archive before deleting a PUBLISHED definition）',
      );
    }

    // TODO: 迁移至 DomainCrudService —— 过渡期方案
    await this.definitionsCrud.updateFlowDefinition({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  /**
   * 发布 —— DRAFT → PUBLISHED；同租户同 flowCode 之前发布的版本自动归档
   * Publish — set DRAFT to PUBLISHED and archive the previously PUBLISHED version of the same flowCode.
   */
  async publish(id: string): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const existing = await this.prisma.flowDefinition.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(
        `流程定义不存在（Flow definition not found）: ${id}`,
      );
    }
    if (existing.tenantId !== tenantId || existing.scope !== FlowScope.TENANT) {
      throw new ForbiddenException(
        '仅租户自有的流程定义可发布（Only TENANT-scoped definitions can be published）',
      );
    }
    if (existing.status !== FlowDefinitionStatus.DRAFT) {
      throw new BadRequestException(
        '仅 DRAFT 状态的流程定义可发布（Only DRAFT definitions can be published）',
      );
    }

    // 计算新版本号：取该 flowCode 下最大版本 + 1
    // (Compute next version — max(version) + 1 for the same flowCode within tenant.)
    const latest = await this.prisma.flowDefinition.findFirst({
      where: {
        tenantId,
        flowCode: existing.flowCode,
        scope: FlowScope.TENANT,
        deletedAt: null,
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const nextVersion = (latest?.version ?? existing.version) + 1;

    // 事务：归档旧 PUBLISHED + 当前置 PUBLISHED
    // (Transaction — archive previous PUBLISHED and publish current.)
    const published = await this.prisma.$transaction(async (tx) => {
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.definitionsCrud.updateManyFlowDefinitions(
        {
          where: {
            tenantId,
            flowCode: existing.flowCode,
            scope: FlowScope.TENANT,
            status: FlowDefinitionStatus.PUBLISHED,
            deletedAt: null,
            id: { not: existing.id },
          },
          data: { status: FlowDefinitionStatus.ARCHIVED },
        },
        tx,
      );
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      return this.definitionsCrud.updateFlowDefinition(
        {
          where: { id: existing.id },
          data: {
            status: FlowDefinitionStatus.PUBLISHED,
            version: nextVersion,
          },
        },
        tx,
      );
    });
    return published;
  }

  /**
   * 克隆 —— 从平台模板（PLATFORM scope）复制到当前租户
   * Clone — duplicate a PLATFORM template to the current tenant as a DRAFT.
   */
  async cloneFromTemplate(id: string, overrideName?: string): Promise<unknown> {
    const tenantId = this.requireTenantId();
    const template = await this.prisma.flowDefinition.findFirst({
      where: { id, deletedAt: null },
    });
    if (!template) {
      throw new NotFoundException(
        `平台模板不存在（Platform template not found）: ${id}`,
      );
    }
    if (template.scope !== FlowScope.PLATFORM) {
      throw new BadRequestException(
        '仅可从平台模板克隆（Source must be a PLATFORM template）',
      );
    }

    const newId = ulid();
    // TODO: 迁移至 DomainCrudService —— 过渡期方案
    const cloned = await this.definitionsCrud.createFlowDefinition({
      data: {
        id: newId,
        tenantId,
        flowCode: template.flowCode,
        name: overrideName ?? template.name,
        description: template.description,
        scope: FlowScope.TENANT,
        sourceTemplateId: template.id,
        businessType: template.businessType,
        version: 1,
        status: FlowDefinitionStatus.DRAFT,
        modelJson: template.modelJson as Prisma.InputJsonValue,
        designerJson: (template.designerJson ?? null) as Prisma.InputJsonValue,
        formConfig: (template.formConfig ?? null) as Prisma.InputJsonValue,
        callbackConfig: (template.callbackConfig ??
          null) as Prisma.InputJsonValue,
      },
    });
    this.logger.log(
      'Cloned platform template（已克隆平台模板）: from= to= tenantId=', { id: template.id, newId, tenantId },
    );
    return cloned;
  }

  /**
   * 解析当前租户 ID（Resolve current tenant id from AsyncLocalStorage）
   */
  private requireTenantId(): string {
    const tenantId = this.tenantContext.getCurrentTenantId();
    if (!tenantId) {
      throw new ForbiddenException(
        '缺少租户上下文（Missing tenant context）',
      );
    }
    return tenantId;
  }
}
