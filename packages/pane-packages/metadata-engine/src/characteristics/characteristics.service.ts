import { Injectable, BadRequestException, Inject, Optional } from '@nestjs/common';
import {
  PrismaService,
  DomainCrudService,
  PLATFORM_TENANT_ID,
  generateCode,
  type QueryParams,
  type ListResponse,
  DomainHooks,
} from '@pane/server-core';
import { extractDependencies } from '@pane/shared';
import { ulid } from 'ulid';
import {
  PLATFORM_WRITER_PROVIDER,
  type IPlatformWriterProvider,
  type PlatformWriterUser,
} from '../platform-auth/platform-writer.provider';
import {
  createAutoCodeBeforeCreate,
  createRefCheckBeforeDelete,
  requireDomainConfig,
} from '../internal/hooks';
import { type PlatformSimpleCharacteristicDto } from './dto/characteristic.dto';

import type { Characteristic, Prisma } from '@prisma/client';

const CONFIG = requireDomainConfig('characteristic');

const VALID_DATA_TYPES = ['enum', 'string', 'number', 'integer', 'boolean', 'date', 'reference', 'file', 'drawing'] as const;
const REFERENCE_TARGETS = new Set([
  'Item',
  'ItemCategory',
  'Bom',
  'Operation',
  'OperationType',
  'Characteristic',
  'CharacteristicOption',
  'WorkCenter',
  'Equipment',
  'UnitOfMeasure',
  'Industry',
  'WarehouseType',
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertReferenceFilter(filter: Record<string, unknown> | undefined): void {
  if (!filter) return;
  for (const [key, value] of Object.entries(filter)) {
    const valueType = typeof value;
    const isAllowedValue = valueType === 'string' || valueType === 'number' || valueType === 'boolean';
    if (!key || !isAllowedValue) {
      throw new BadRequestException('对象引用过滤条件仅支持普通键值，值必须是字符串、数字或布尔');
    }
  }
}

interface AssociatedTarget {
  targetType: string;
  targetId: string;
  targetName: string;
}

/**
 * 特征服务 — 生命周期实体 CRUD + 选项子资源
 *
 * 平台写权限断言通过可选注入 IPlatformWriterProvider.assertPlatformWriter 实现。
 * 未注入时（默认）：不限制写权限。
 */
@Injectable()
export class CharacteristicsService {
  private readonly hooks: DomainHooks<Characteristic>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crud: DomainCrudService,
    @Optional()
    @Inject(PLATFORM_WRITER_PROVIDER)
    private readonly industryFilter?: IPlatformWriterProvider,
  ) {
    this.hooks = {
      getDefaultInclude: () => ({
        unit: { select: { id: true, code: true, name: true, symbol: true } },
        category: { select: { id: true, code: true, name: true } },
      }),

      afterList: async (entities: Characteristic[]): Promise<Characteristic[]> => {
        return this.enrichWithAssociatedTargets(entities);
      },

      beforeCreate: createAutoCodeBeforeCreate({
        entityType: 'Characteristic',
        prefix: 'CHR',
        digits: 6,
        tableName: 'characteristics',
      }),

      beforeDelete: createRefCheckBeforeDelete(
        '特征',
        [
          {
            model: 'characteristicAssignment',
            field: 'characteristicId',
            entityName: '特征分配',
          },
          {
            model: 'characteristicValue',
            field: 'characteristicId',
            entityName: '特征值',
          },
        ],
        { tenantId: PLATFORM_TENANT_ID },
      ),
    };
  }

  /**
   * 批量解析特征绑定的目标实体名称（R05 批量预加载模式）
   */
  private async enrichWithAssociatedTargets(entities: Characteristic[]): Promise<Characteristic[]> {
    if (entities.length === 0) return entities;

    const charIds = entities.map((e) => e.id);

    // 1. 批量获取所有 assignments
    const assignments = await this.prisma.characteristicAssignment.findMany({
      where: {
        characteristicId: { in: charIds },
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
      select: { characteristicId: true, targetType: true, targetId: true },
    });

    if (assignments.length === 0) return entities;

    // 2. 按 targetType 分组，收集 targetId
    const itemCategoryIds = new Set<string>();
    const operationTypeIds = new Set<string>();

    for (const a of assignments) {
      if (a.targetType === 'ITEM_CATEGORY') itemCategoryIds.add(a.targetId);
      else if (a.targetType === 'OPERATION_TYPE') operationTypeIds.add(a.targetId);
    }

    // 3. 批量解析目标名称
    const nameMap = new Map<string, string>();

    if (itemCategoryIds.size > 0) {
      const categories = await this.prisma.itemCategory.findMany({
        where: { id: { in: [...itemCategoryIds] }, deletedAt: null },
        select: { id: true, name: true },
      });
      for (const c of categories) nameMap.set(c.id, c.name);
    }

    if (operationTypeIds.size > 0) {
      const opTypes = await this.prisma.operationType.findMany({
        where: { id: { in: [...operationTypeIds] }, deletedAt: null },
        select: { id: true, name: true },
      });
      for (const o of opTypes) nameMap.set(o.id, o.name);
    }

    // 4. 构建 characteristicId → targets[] 映射
    const targetsByChar = new Map<string, AssociatedTarget[]>();
    for (const a of assignments) {
      const name = nameMap.get(a.targetId);
      if (!name) continue; // 目标已删除，跳过
      const list = targetsByChar.get(a.characteristicId) ?? [];
      list.push({ targetType: a.targetType, targetId: a.targetId, targetName: name });
      targetsByChar.set(a.characteristicId, list);
    }

    // 5. 附加到每个实体
    return entities.map((entity) => {
      const targets = targetsByChar.get(entity.id) ?? [];
      (entity as Record<string, unknown>).associatedTargets = targets;
      return entity;
    });
  }

  // ─── 标准 CRUD ──────────────────────────────────────────────────

  async findAll(
    params: QueryParams,
    _user?: PlatformWriterUser,
  ): Promise<ListResponse<Characteristic>> {
    return this.crud.findAll<Characteristic>(CONFIG, params, this.hooks);
  }

  async findById(id: string): Promise<Characteristic> {
    return this.crud.findById<Characteristic>(CONFIG, id, {
      unit: { select: { id: true, code: true, name: true, symbol: true } },
      category: { select: { id: true, code: true, name: true } },
      options: {
        where: { deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      },
    });
  }

  async create(data: object, user?: PlatformWriterUser): Promise<Characteristic> {
    this.assertWriter(user);
    return this.crud.create<Characteristic>(CONFIG, data, this.hooks);
  }

  async update(id: string, data: object, user?: PlatformWriterUser): Promise<Characteristic> {
    this.assertWriter(user);
    return this.crud.update<Characteristic>(CONFIG, id, data, this.hooks);
  }

  async delete(id: string, user?: PlatformWriterUser): Promise<void> {
    this.assertWriter(user);
    // 平台管理员可删除任何特征（含历史 PACK 来源数据），由引用校验钩子兜底业务一致性。
    return this.crud.delete<Characteristic>(CONFIG, id, this.hooks);
  }

  async batchDelete(
    ids: string[],
    user?: PlatformWriterUser,
  ): Promise<{ success: number; failed: number }> {
    this.assertWriter(user);
    // 平台管理员可批量删除任何特征，无 data_origin 过滤；引用校验由 beforeDelete 钩子负责。
    return this.crud.batchDelete<Characteristic>(CONFIG, ids, this.hooks);
  }

  // ─── 生命周期 ─────────────────────────────────────────────────

  async publish(id: string, user?: PlatformWriterUser): Promise<Characteristic> {
    this.assertWriter(user);
    return this.crud.publish<Characteristic>(CONFIG, id, this.hooks);
  }

  async archive(id: string, reason?: string, user?: PlatformWriterUser): Promise<Characteristic> {
    this.assertWriter(user);
    return this.crud.archive<Characteristic>(CONFIG, id, reason, this.hooks);
  }

  async revertToDraft(id: string, user?: PlatformWriterUser): Promise<Characteristic> {
    this.assertWriter(user);
    return this.crud.revertToDraft<Characteristic>(CONFIG, id, this.hooks);
  }

  // ─── 内部辅助 ─────────────────────────────────────────────────

  /** 平台写权限断言（未注入 Provider 时默认放行） */
  private assertWriter(user: PlatformWriterUser | undefined): void {
    if (!this.industryFilter) return;
    this.industryFilter.assertPlatformWriter(user);
  }

  // ─── 极简创建（平台侧） ─────────────────────────────────────────

  /**
   * 平台侧极简创建 — 运营人员仅提供 name + options，后端自动推导 dataType / code。
   * 如果传入 options，自动创建 CharacteristicOption 子记录并将 dataType 推导为 ENUM。
   */
  async simpleCreate(
    dto: PlatformSimpleCharacteristicDto,
    user?: PlatformWriterUser,
  ): Promise<Characteristic> {
    this.assertWriter(user);
    // 数据类型：优先取用户显式选择，降级自动推导
    const rawDataType = dto.dataType ?? (dto.options?.length ? 'enum' : 'string');
    const dataType = rawDataType.toLowerCase();
    if (!VALID_DATA_TYPES.includes(dataType as typeof VALID_DATA_TYPES[number])) {
      throw new BadRequestException(`不支持的数据类型: ${rawDataType}。支持的类型: ${VALID_DATA_TYPES.join(', ')}`);
    }
    const code = await generateCode(this.prisma, 'Characteristic', 'CHR', 6, 'characteristics');
    const charId = ulid();

    const extensions: Record<string, unknown> = {};
    if (dto.allowedRoles?.length) {
      extensions.allowedRoles = dto.allowedRoles;
    }
    if (dataType === 'reference') {
      const referenceTarget = dto.referenceTarget?.trim();
      if (!referenceTarget) {
        throw new BadRequestException('对象引用类型必须配置引用目标');
      }
      if (!REFERENCE_TARGETS.has(referenceTarget)) {
        throw new BadRequestException(`不支持的对象引用目标: ${referenceTarget}`);
      }
      if (dto.referenceFilter !== undefined && !isPlainRecord(dto.referenceFilter)) {
        throw new BadRequestException('对象引用过滤条件必须是普通 JSON 对象');
      }
      assertReferenceFilter(dto.referenceFilter);
      extensions.referenceTarget = referenceTarget;
      if (dto.referenceFilter && Object.keys(dto.referenceFilter).length > 0) {
        extensions.referenceFilter = dto.referenceFilter;
      }
      if (dto.referenceDisplayField?.trim()) {
        extensions.referenceDisplayField = dto.referenceDisplayField.trim();
      }
      if (dto.referenceValueField?.trim()) {
        extensions.referenceValueField = dto.referenceValueField.trim();
      }
    } else if (dto.referenceTarget || dto.referenceFilter) {
      throw new BadRequestException('只有对象引用类型才能配置引用目标或引用过滤条件');
    }

    // #3 派生属性 dependsOn 自动解析：从公式表达式提取依赖特征 code
    const derivedFormula = dto.derivedFormula?.trim();
    const autoDependsOn = derivedFormula
      ? extractDependencies(derivedFormula)
      : [];

    const writeOptions = { tenantValue: () => PLATFORM_TENANT_ID };

    // 通过 DomainCrudService 创建主实体（跳过 hooks，此处手动生成 code）
    // Prisma schema 中 Characteristic 模型同时有标量 unitId/categoryId 和关联 unit/category，
    // Prisma Client 的 create 操作只接受关联形式（connect），不接受裸标量 ID。
    // formulaDescription 不在 Characteristic 模型上（它在 CharacteristicAssignment 上），不传。
    const createData: Record<string, unknown> = {
      id: charId,
      code,
      name: dto.name,
      dataType,
      description: dto.description ?? null,
      sortOrder: dto.sortOrder ?? 0,
      isDerived: dto.isDerived ?? (derivedFormula ? true : false),
      formulaExpression: derivedFormula ?? null,
      dependsOn: autoDependsOn,
      validation: dto.validation as Prisma.InputJsonValue | undefined,
      extensions: extensions as Prisma.InputJsonValue,
      allowedRoles: dto.allowedRoles ?? ['FIXED', 'VARIANT'],
      defaultRole: 'FIXED',
      publishStatus: 'PUBLISHED',
    };
    if (dto.unitId) {
      createData.unit = { connect: { id: dto.unitId } };
    }
    if (dto.categoryId) {
      createData.category = { connect: { id: dto.categoryId } };
    }

    await this.crud.create<Characteristic>(
      CONFIG,
      createData,
      undefined,
      writeOptions,
    );

    // 批量创建子选项
    if (dto.options?.length) {
      const optionsData = dto.options.map((opt, idx) => ({
        id: ulid(),
        characteristicId: charId,
        code: `${code}_OPT${String(idx + 1).padStart(3, '0')}`,
        label: opt.label,
        sortOrder: opt.sortOrder ?? idx,
      }));
      await this.crud.bulkCreate('characteristicOption', optionsData, writeOptions);
    }

    // 重新加载含子选项的完整实体
    return this.getDetail(charId) as Promise<Characteristic>;
  }

  // ─── 聚合详情（含选项列表） ────────────────────────────────────

  async getDetail(id: string) {
    const char = await this.prisma.characteristic.findFirst({
      where: { id, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
      include: {
        unit: { select: { id: true, code: true, name: true, symbol: true } },
        category: { select: { id: true, code: true, name: true } },
        options: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!char) {
      throw new BadRequestException(`特征（ID: ${id}）不存在`);
    }
    return char;
  }
}
