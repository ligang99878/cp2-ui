import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService, PLATFORM_TENANT_ID } from '@pane/server-core';
import { ulid } from 'ulid';
import type { ResolvedCharacteristic } from './characteristic-resolution.service';
import { CharacteristicResolutionService } from './characteristic-resolution.service';
import { CharBindingsCrud } from './char-bindings-crud.helper';

/** 特征校验规则（与 validation JSON 字段对应） */
interface ValidationRule {
  required?: boolean;
  min?: number;
  max?: number;
  minDate?: string;
  maxDate?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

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

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearPart, monthPart, dayPart] = value.split('-');
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

/**
 * 特征值服务 — 实例级特征值 CRUD
 *
 * 职责：对 CharacteristicValue 表执行写入操作。
 * 写入前校验：目标特征必须在实体的 schema 中存在（由 ResolutionService 确认），
 * 且值必须符合特征定义的 validation 规则。
 */
@Injectable()
export class CharValuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolutionService: CharacteristicResolutionService,
    private readonly charCrud: CharBindingsCrud,
  ) {}

  /**
   * 设置单个特征值（upsert 语义）。
   * 校验：characteristicId 必须在该实体的 schema 中，且 value 通过 validation 规则。
   */
  async setValue(
    entityType: string,
    entityId: string,
    characteristicId: string,
    value: string | null,
  ) {
    // 校验 schema 合法性并获取特征定义
    const characteristic = await this.findCharacteristicInSchema(
      entityType,
      entityId,
      characteristicId,
    );

    // #4 validation JSON 在写入路径强制执行
    this.validateValue(value, characteristic);

    const existing = await this.prisma.characteristicValue.findFirst({
      where: {
        characteristicId,
        entityType,
        entityId,
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
    });

    if (existing) {
      // TODO: 迁移至 DomainCrudService——CharacteristicValue 未注册 DomainConfig，过渡期方案
      return this.charCrud.updateValue({
        where: { id: existing.id },
        data: { value },
      });
    }

    // TODO: 迁移至 DomainCrudService——CharacteristicValue 未注册 DomainConfig，过渡期方案
    return this.charCrud.createValue({
      data: {
        id: ulid(),
        tenantId: PLATFORM_TENANT_ID,
        characteristicId,
        entityType,
        entityId,
        value,
      },
    });
  }

  /**
   * 批量设置特征值（事务，R07 合规）。
   * 所有 characteristicIds 必须在该实体的 schema 中，且每个值通过 validation 规则。
   */
  async batchSetValues(
    entityType: string,
    entityId: string,
    values: Array<{ characteristicId: string; value: string | null }>,
  ) {
    if (values.length === 0) return { updated: 0 };

    // 批量校验 schema 合法性并收集特征定义
    const schema = await this.resolutionService.resolveSchema(entityType, entityId);
    const charMap = new Map(
      schema.map((a) => [a.characteristicId, a.characteristic]),
    );

    const invalidIds = values
      .filter((v) => !charMap.has(v.characteristicId))
      .map((v) => v.characteristicId);

    if (invalidIds.length > 0) {
      throw new BadRequestException(
        `以下特征不在该实体的 schema 中: ${invalidIds.join(', ')}`,
      );
    }

    // #4 validation JSON 在写入路径强制执行
    for (const { characteristicId, value } of values) {
      const characteristic = charMap.get(characteristicId)!;
      this.validateValue(value, characteristic);
    }

    // 事务内批量 upsert
    let updated = 0;
    await this.prisma.$transaction(async (tx) => {
      // 批量预加载已有值记录
      const existingValues = await tx.characteristicValue.findMany({
        where: {
          entityType,
          entityId,
          characteristicId: { in: values.map((v) => v.characteristicId) },
          tenantId: PLATFORM_TENANT_ID,
          deletedAt: null,
        },
      });
      const existingMap = new Map(existingValues.map((v) => [v.characteristicId, v]));

      for (const { characteristicId, value } of values) {
        const existing = existingMap.get(characteristicId);
        if (existing) {
          await this.charCrud.updateValue({
            where: { id: existing.id },
            data: { value },
          }, tx);
        } else {
          await this.charCrud.createValue({
            data: {
              id: ulid(),
              tenantId: PLATFORM_TENANT_ID,
              characteristicId,
              entityType,
              entityId,
              value,
            },
          }, tx);
        }
        updated++;
      }
    });

    return { updated };
  }

  /**
   * 清除特征值（软删除）。
   */
  async clearValue(entityType: string, entityId: string, characteristicId: string) {
    const existing = await this.prisma.characteristicValue.findFirst({
      where: {
        characteristicId,
        entityType,
        entityId,
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
    });

    if (!existing) return;

    // TODO: 迁移至 DomainCrudService——CharacteristicValue 未注册 DomainConfig，过渡期方案
    await this.charCrud.updateValue({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
  }

  /** 在 schema 中查找特征定义；不存在则抛错 */
  private async findCharacteristicInSchema(
    entityType: string,
    entityId: string,
    characteristicId: string,
  ): Promise<ResolvedCharacteristic['characteristic']> {
    const schema = await this.resolutionService.resolveSchema(entityType, entityId);
    const item = schema.find((a) => a.characteristicId === characteristicId);
    if (!item) {
      throw new BadRequestException(
        `特征（ID: ${characteristicId}）不在该实体的 schema 中，无法设值`,
      );
    }
    return item.characteristic;
  }

  /** #4 执行 validation JSON 规则校验 */
  private validateValue(
    value: string | null,
    characteristic: ResolvedCharacteristic['characteristic'],
  ): void {
    const rule = (characteristic.validation ?? {}) as ValidationRule;
    const dataType = characteristic.dataType.toLowerCase();
    const name = characteristic.name;

    // required：空字符串 / null / undefined 均视为空
    if (rule.required && (value === null || value === undefined || value === '')) {
      throw new BadRequestException(`特征「${name}」为必填项`);
    }

    // 空值且非必填，跳过后续类型/格式校验
    if (value === null || value === undefined || value === '') return;

    // 数值 / 整数
    if (dataType === 'number' || dataType === 'integer') {
      const num = dataType === 'integer'
        ? Number.parseInt(value, 10)
        : Number.parseFloat(value);
      if (Number.isNaN(num)) {
        throw new BadRequestException(`特征「${name}」必须是数值`);
      }
      if (rule.min !== undefined && num < rule.min) {
        throw new BadRequestException(`特征「${name}」不能小于 ${rule.min}`);
      }
      if (rule.max !== undefined && num > rule.max) {
        throw new BadRequestException(`特征「${name}」不能大于 ${rule.max}`);
      }
      return;
    }

    // 布尔
    if (dataType === 'boolean') {
      const lower = value.toLowerCase();
      if (lower !== 'true' && lower !== 'false') {
        throw new BadRequestException(`特征「${name}」必须是 true 或 false`);
      }
      return;
    }

    // 日期
    if (dataType === 'date') {
      if (!isValidDateOnly(value)) {
        throw new BadRequestException(`特征「${name}」必须是合法日期，格式为 YYYY-MM-DD`);
      }
      if (rule.minDate && isValidDateOnly(rule.minDate) && value < rule.minDate) {
        throw new BadRequestException(`特征「${name}」不能早于 ${rule.minDate}`);
      }
      if (rule.maxDate && isValidDateOnly(rule.maxDate) && value > rule.maxDate) {
        throw new BadRequestException(`特征「${name}」不能晚于 ${rule.maxDate}`);
      }
      return;
    }

    // 对象引用
    if (dataType === 'reference') {
      const extensions = isPlainRecord(characteristic.extensions) ? characteristic.extensions : {};
      const referenceTarget = extensions.referenceTarget;
      if (typeof referenceTarget !== 'string' || referenceTarget.trim() === '') {
        throw new BadRequestException(`特征「${name}」缺少对象引用目标配置`);
      }
      if (!REFERENCE_TARGETS.has(referenceTarget)) {
        throw new BadRequestException(`特征「${name}」配置了不支持的对象引用目标: ${referenceTarget}`);
      }
      return;
    }

    // 字符串 / 枚举（统一按字符串校验长度与正则）
    if (rule.minLength !== undefined && value.length < rule.minLength) {
      throw new BadRequestException(
        `特征「${name}」长度不能小于 ${rule.minLength}`,
      );
    }
    if (rule.maxLength !== undefined && value.length > rule.maxLength) {
      throw new BadRequestException(
        `特征「${name}」长度不能大于 ${rule.maxLength}`,
      );
    }
    if (rule.pattern !== undefined && rule.pattern !== '') {
      try {
        const regex = new RegExp(rule.pattern);
        if (!regex.test(value)) {
          throw new BadRequestException(`特征「${name}」格式不符合要求`);
        }
      } catch {
        // 规则本身非法时不阻断业务，仅跳过该校验
      }
    }
  }
}
