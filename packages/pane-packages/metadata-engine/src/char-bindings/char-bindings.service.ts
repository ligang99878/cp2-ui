import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService, PLATFORM_TENANT_ID } from '@pane/server-core';
import { EAV_ENTITY_TYPE_CODE_MAP, EAV_TARGET_TYPES, EAV_TARGET_TYPE_SET } from '@pane/shared';
import type { Prisma } from '@prisma/client';
import { ulid } from 'ulid';
import { CharBindingsCrud } from './char-bindings-crud.helper';
import { CharacteristicResolutionService } from './characteristic-resolution.service';

/** 所有查询统一的 characteristic include 模式 */
const CHAR_INCLUDE = {
  characteristic: {
    select: {
      id: true,
      code: true,
      name: true,
      dataType: true,
      allowedRoles: true,
      formulaExpression: true,
      unit: { select: { id: true, code: true, name: true, symbol: true } },
      options: {
        where: { deletedAt: null },
        orderBy: { sortOrder: 'asc' as const },
        select: { id: true, code: true, label: true, sortOrder: true },
      },
    },
  },
} as const;

function resolveTargetType(entityTypeCode: string | undefined | null): string {
  if (!entityTypeCode) return '';
  // 拦截字符串字面量 'undefined'/'null'：前端可能因模板拼接误将 JS undefined 转为字符串，
  // 这里统一当作空值处理，避免原样拼接进报错文案造成诊断困难。
  if (entityTypeCode === 'undefined' || entityTypeCode === 'null') return '';
  const mapped =
    EAV_ENTITY_TYPE_CODE_MAP[
      entityTypeCode as keyof typeof EAV_ENTITY_TYPE_CODE_MAP
    ];
  return mapped ?? entityTypeCode;
}

function assertValidTargetType(targetType: string): void {
  // 「特征绑定」属于 EAV schema（模式）定义，与「实例值」无关。
  // 文案不再误导用户跳到 /api/char-values（那是面向实例数据的端点）。
  if (!targetType) {
    throw new BadRequestException(
      '特征绑定缺少 targetType（目标对象类型），请检查前端是否传递了有效的对象编码。',
    );
  }
  if (!EAV_TARGET_TYPE_SET.has(targetType)) {
    throw new BadRequestException(
      `特征绑定不支持 targetType: ${targetType}。合法值：${EAV_TARGET_TYPES.join(' / ')}。`,
    );
  }
}

/**
 * 特征绑定服务 — schema 定义 CRUD（HIERARCHICAL + FLAT 策略统一支持）
 *
 * 基于 CharacteristicAssignment 物理表，直接操作 Prisma（不走 DomainCrudService）。
 * - HIERARCHICAL: ITEM_CATEGORY / OPERATION_TYPE / WORK_CENTER_TYPE / EQUIPMENT_TYPE
 * - FLAT: SALES_ORDER / SALES_ORDER_ITEM 等无分类对象
 *
 * 实例级特征值操作由 CharValuesService 负责。
 */
@Injectable()
export class CharBindingsService {
  private readonly logger = new Logger(CharBindingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly charCrud: CharBindingsCrud,
    private readonly resolutionService: CharacteristicResolutionService,
  ) {}

  // ─── 列表查询 ─────────────────────────────────────────────────

  /** 按目标实体查询绑定列表（支持 HIERARCHICAL 分类/类型级和 FLAT 对象级） */
  async list(query: { instanceId?: string; targetType?: string; targetId?: string; pageSize?: number }) {
    const where: Record<string, unknown> = {
      tenantId: PLATFORM_TENANT_ID,
      deletedAt: null,
    };

    if (query.instanceId) {
      const ids = query.instanceId.split(',').map((s) => s.trim()).filter(Boolean);
      if (ids.length === 1) {
        where.targetId = ids[0];
      } else {
        where.targetId = { in: ids };
      }
    }
    if (query.targetType) {
      const resolved = resolveTargetType(query.targetType);
      where.targetType = resolved;
    }
    if (query.targetId) {
      where.targetId = query.targetId;
    }

    const take = Math.min(Math.max(query.pageSize ?? 500, 1), 5000);

    const data = await this.prisma.characteristicAssignment.findMany({
      where,
      include: CHAR_INCLUDE,
      orderBy: { sortOrder: 'asc' },
      take,
    });

    return { data };
  }

  /** 反查：某个特征被哪些实体绑定 */
  async byCharacteristic(characteristicId: string) {
    const data = await this.prisma.characteristicAssignment.findMany({
      where: {
        characteristicId,
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
      include: CHAR_INCLUDE,
      orderBy: { sortOrder: 'asc' },
    });
    return { data };
  }

  // ─── 单条 CRUD ────────────────────────────────────────────────

  async create(input: object) {
    // 入参对外放宽为 object（兼容 class-validator DTO 实例），内部统一按 Record 访问
    const dto = input as Record<string, unknown>;
    const characteristicId = dto.characteristicId as string;
    const targetType = resolveTargetType((dto.entityTypeCode as string) || (dto.targetType as string) || '');
    const targetId = (dto.instanceId as string) || (dto.targetId as string);

    if (!characteristicId || !targetType || !targetId) {
      throw new BadRequestException('characteristicId、entityTypeCode/targetType、instanceId/targetId 均为必填');
    }

    assertValidTargetType(targetType);

    // FK 校验
    const charExists = await this.prisma.characteristic.findFirst({
      where: { id: characteristicId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
      select: { id: true, allowedRoles: true },
    });
    if (!charExists) {
      throw new BadRequestException(`特征（ID: ${characteristicId}）不存在`);
    }

    // 校验角色是否在允许范围内
    const role = (dto.role as string) ?? 'FIXED';
    if (charExists.allowedRoles && charExists.allowedRoles.length > 0) {
      if (!charExists.allowedRoles.includes(role)) {
        throw new BadRequestException(
          `此属性不允许角色 ${role}，允许值：${charExists.allowedRoles.join(', ')}`,
        );
      }
    }

    // 检查重复绑定
    const existing = await this.prisma.characteristicAssignment.findFirst({
      where: { characteristicId, targetType, targetId, deletedAt: null },
    });
    if (existing) {
      throw new BadRequestException(`该特征已绑定到此实体`);
    }

    // TODO: 迁移至 DomainCrudService——CharacteristicAssignment 未注册 DomainConfig，过渡期方案
     
    const entity = await this.charCrud.createAssignment({
      data: {
        id: ulid(),
        tenantId: PLATFORM_TENANT_ID,
        characteristicId,
        targetType,
        targetId,
        role,
        inputMode: (dto.inputMode as string) ?? 'REQUIRED',
        isActive: dto.isActive !== undefined ? (dto.isActive as boolean) : true,
        isRequired: dto.isRequired !== undefined ? (dto.isRequired as boolean) : false,
        sortOrder: (dto.sortOrder as number) ?? 0,
        derivedFormula: (dto.derivedFormula as string) ?? null,
        dependsOnCodes: (dto.dependsOnCodes as string[]) ?? [],
        formulaDescription: (dto.formulaDescription as string) ?? null,
        visibilityRuleOverride: (dto.visibilityRule as object) ?? undefined,
      },
      include: CHAR_INCLUDE,
    });

    // #5 绑定关系变更后清除对应实体的 schema 缓存
    this.resolutionService.clearSchemaCache(targetType, targetId);

    return entity;
  }

  async update(id: string, input: object) {
    const dto = input as Record<string, unknown>;
    const existing = await this.prisma.characteristicAssignment.findFirst({
      where: { id, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(`特征绑定（ID: ${id}）不存在`);
    }

    // 构建更新数据，只更新传入的字段（移除 value 字段）
    const updateData: Record<string, unknown> = {};
    const allowedFields = [
      'role', 'inputMode', 'isActive', 'isRequired',
      'sortOrder', 'derivedFormula', 'dependsOnCodes',
      'formulaDescription', 'overrideDefault',
    ];
    for (const field of allowedFields) {
      if (dto[field] !== undefined) {
        updateData[field] = dto[field];
      }
    }
    // 前端 visibilityRule → DB visibilityRuleOverride
    if (dto.visibilityRule !== undefined) {
      updateData.visibilityRuleOverride = dto.visibilityRule;
    }

    // TODO: 迁移至 DomainCrudService——CharacteristicAssignment 未注册 DomainConfig，过渡期方案
    const entity = await this.charCrud.updateAssignment({
      where: { id },
      data: updateData,
      include: CHAR_INCLUDE,
    });

    // #5 绑定关系变更后清除对应实体的 schema 缓存
    this.resolutionService.clearSchemaCache(existing.targetType, existing.targetId);

    return entity;
  }

  async remove(id: string) {
    const existing = await this.prisma.characteristicAssignment.findFirst({
      where: { id, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(`特征绑定（ID: ${id}）不存在`);
    }

    // TODO: 迁移至 DomainCrudService——CharacteristicAssignment 未注册 DomainConfig，过渡期方案
    await this.charCrud.updateAssignment({
      where: { id },
      data: { deletedAt: new Date() },
    });

    // #5 绑定关系变更后清除对应实体的 schema 缓存
    this.resolutionService.clearSchemaCache(existing.targetType, existing.targetId);
  }

  // ─── 批量操作 ──────────────────────────────────────────────────

  /** 批量多对多绑定：N 个目标 × M 个特征（仅分类/类型级） */
  async batchMulti(dto: {
    instanceIds: string[];
    entityTypeCode: string;
    characteristics: Array<{
      characteristicId: string;
      role?: string;
      inputMode?: string;
      sortOrder?: number;
    }>;
  }) {
    const targetType = resolveTargetType(dto.entityTypeCode);
    if (!targetType || !EAV_TARGET_TYPE_SET.has(targetType)) {
      // 诊断日志：记录调用方传入的原始 dto，帮助定位前端发送了什么不合法值。
      this.logger.warn('char-bindings.batchMulti 拒绝请求：非法 entityTypeCode', {
        entityTypeCode: dto.entityTypeCode,
        resolvedTargetType: targetType,
        typeofEntityTypeCode: typeof dto.entityTypeCode,
        instanceIds: dto.instanceIds,
        characteristicCount: dto.characteristics?.length ?? 0,
      });
    }
    assertValidTargetType(targetType);

    let total = 0;
    let created = 0;
    let skipped = 0;
    const errors: Array<{ message: string }> = [];

    // 预加载：批量查询所有涉及特征的 allowedRoles，避免在循环内 N+1 查询；
    // 与单条 create 路径使用同一校验逻辑，防止批量接口绕过角色约束。
    const charIds = [...new Set(dto.characteristics.map((c) => c.characteristicId))];
    const charDefs = await this.prisma.characteristic.findMany({
      where: { id: { in: charIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
      select: { id: true, allowedRoles: true },
    });
    const charMap = new Map(charDefs.map((c) => [c.id, c]));

    await this.prisma.$transaction(async (tx) => {
      const ctx = { tx, targetType, charMap };
      for (const instanceId of dto.instanceIds) {
        for (const char of dto.characteristics) {
          total++;
          const result = await this.processInstanceBinding(ctx, instanceId, char);
          if (result === 'created') created++;
          else skipped++;
          if (result instanceof Error) {
            errors.push({ message: result.message });
          }
        }
      }
    });

    // #5 批量绑定后清除每个目标实体的 schema 缓存
    for (const instanceId of dto.instanceIds) {
      this.resolutionService.clearSchemaCache(targetType, instanceId);
    }

    return { total, created, skipped, errors };
  }

  /**
   * 处理单个实例的特征绑定：校验 → 查重 → 创建。
   * @returns 'created' | 'skipped' | Error（含错误信息）
   */
  private async processInstanceBinding(
    ctx: {
      tx: Prisma.TransactionClient;
      targetType: string;
      charMap: Map<string, { id: string; allowedRoles: string[] | null }>;
    },
    instanceId: string,
    char: { characteristicId: string; role?: string; inputMode?: string; sortOrder?: number },
  ): Promise<'created' | 'skipped' | Error> {
    const { tx, targetType, charMap } = ctx;
    // 角色合法性校验：与 CharBindingsService.create 一致
    const charDef = charMap.get(char.characteristicId);
    const role = char.role ?? 'FIXED';
    if (!charDef) {
      return new Error(`${instanceId}/${char.characteristicId}: 特征不存在或不属于平台租户`);
    }
    if (charDef.allowedRoles?.length && !charDef.allowedRoles.includes(role)) {
      return new Error(
        `${instanceId}/${char.characteristicId}: 不允许角色 ${role}，允许值：${charDef.allowedRoles.join(', ')}`,
      );
    }

    const existing = await tx.characteristicAssignment.findFirst({
      where: {
        characteristicId: char.characteristicId,
        targetType,
        targetId: instanceId,
        deletedAt: null,
      },
    });
    if (existing) {
      return 'skipped';
    }

    try {
      await this.charCrud.createAssignment({
        data: {
          id: ulid(),
          tenantId: PLATFORM_TENANT_ID,
          characteristicId: char.characteristicId,
          targetType,
          targetId: instanceId,
          role,
          inputMode: char.inputMode ?? 'REQUIRED',
          sortOrder: char.sortOrder ?? 0,
          isActive: true,
        },
      }, tx);
      return 'created';
    } catch (err: unknown) {
      const e = err as Error;
      this.logger.error('特征绑定创建失败', { instanceId, characteristicId: char.characteristicId, message: e.message, stack: e.stack });
      return new Error(`${instanceId}/${char.characteristicId}: ${e.message}`);
    }
  }

  /**
   * 从父分类继承特征绑定到当前分类/类型。
   * 查找 instanceId 的父级分类所拥有的特征绑定，复制到当前分类（跳过已存在的）。
   */
  async importFromCategory(dto: { instanceId: string; entityTypeCode: string }) {
    const targetType = resolveTargetType(dto.entityTypeCode);
    assertValidTargetType(targetType);

    // 查找当前目标已有的绑定
    const existing = await this.prisma.characteristicAssignment.findMany({
      where: {
        targetType,
        targetId: dto.instanceId,
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
      select: { characteristicId: true },
    });
    const existingCharIds = new Set(existing.map((a) => a.characteristicId));

    // 查找父分类的 ID（通过对应的分类表）
    let parentId: string | null = null;
    if (targetType === 'ITEM_CATEGORY') {
      const cat = await this.prisma.itemCategory.findFirst({
        where: { id: dto.instanceId, deletedAt: null },
        select: { parentId: true },
      });
      parentId = cat?.parentId ?? null;
    } else if (targetType === 'OPERATION_TYPE') {
      const ot = await this.prisma.operationType.findFirst({
        where: { id: dto.instanceId, deletedAt: null },
        select: { parentId: true },
      });
      parentId = ot?.parentId ?? null;
    }

    if (!parentId) {
      return { imported: 0, skipped: 0, message: '无父级分类或不支持的类型' };
    }

    // 获取父分类的绑定
    const parentBindings = await this.prisma.characteristicAssignment.findMany({
      where: {
        targetType,
        targetId: parentId,
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
    });

    let imported = 0;
    let skipped = 0;
    for (const binding of parentBindings) {
      if (existingCharIds.has(binding.characteristicId)) {
        skipped++;
        continue;
      }
      // TODO: 迁移至 DomainCrudService——CharacteristicAssignment 未注册 DomainConfig，过渡期方案
       
      await this.charCrud.createAssignment({
        data: {
          id: ulid(),
          tenantId: PLATFORM_TENANT_ID,
          characteristicId: binding.characteristicId,
          targetType,
          targetId: dto.instanceId,
          role: binding.role,
          inputMode: binding.inputMode,
          sortOrder: binding.sortOrder,
          isActive: true,
        },
      });
      imported++;
    }

    return { imported, skipped };
  }
}
