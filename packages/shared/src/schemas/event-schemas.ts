/**
 * 事件 Schema 注册表（Event Schema Registry）
 *
 * 按 entityType 定义 MdmChangeEvent.entitySnapshot 的 Zod 校验 schema。
 * 确保审计日志中的快照数据结构合规，支持 AI 消费和数据一致性校验。
 *
 * 设计原则：
 * - 渐进式约束：快照 schema 采用 `.passthrough()` 允许额外字段，避免阻断
 * - 注册表模式：新实体类型只需在 ENTITY_SNAPSHOT_SCHEMAS 中注册即可
 * - 核心字段校验：每个实体类型校验 id + code 等必备标识字段
 */

import { z } from 'zod';

// ═══════════════════════════════════════════════════════════════════
// 基础快照 Schema（所有实体共用的最小结构）
// ═══════════════════════════════════════════════════════════════════

const baseSnapshotSchema = z.object({
  /** 实体 ID（ULID） */
  id: z.string().min(1),
  /** 实体编码 */
  code: z.string().min(1),
}).passthrough();

// ═══════════════════════════════════════════════════════════════════
// 各实体类型的快照 Schema
// ═══════════════════════════════════════════════════════════════════

const itemSnapshotSchema = baseSnapshotSchema.extend({
  standardName: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  baseUnitId: z.string().nullable().optional(),
});

const bomSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().nullable().optional(),
  itemId: z.string().min(1),
  bomType: z.string().optional(),
});

const characteristicSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
  dataType: z.string().min(1),
  dimension: z.string().nullable().optional(),
});

const operationSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
  categoryId: z.string().nullable().optional(),
  workCenterId: z.string().nullable().optional(),
});

const processTemplateSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
  bomId: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
});

const categorySnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
  type: z.string().optional(),
  parentId: z.string().nullable().optional(),
});

const workCenterSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
});

const equipmentSnapshotSchema = baseSnapshotSchema.extend({
  name: z.string().min(1),
  workCenterId: z.string().nullable().optional(),
});

// ═══════════════════════════════════════════════════════════════════
// 注册表
// ═══════════════════════════════════════════════════════════════════

/** 实体类型 → 快照 Zod Schema 映射 */
export const ENTITY_SNAPSHOT_SCHEMAS: Record<string, z.ZodTypeAny> = {
  Item: itemSnapshotSchema,
  Bom: bomSnapshotSchema,
  Characteristic: characteristicSnapshotSchema,
  Operation: operationSnapshotSchema,
  ProcessTemplate: processTemplateSnapshotSchema,
  Category: categorySnapshotSchema,
  ItemCategory: categorySnapshotSchema,
  WorkCenter: workCenterSnapshotSchema,
  Equipment: equipmentSnapshotSchema,
};

/** 校验结果类型 */
export interface SnapshotValidationResult {
  valid: boolean;
  entityType: string;
  /** 未注册的实体类型不阻断，仅标记为 unregistered */
  registered: boolean;
  errors?: string;
}

/**
 * 校验 entitySnapshot 是否符合该 entityType 的 schema。
 *
 * - 已注册类型：严格校验核心字段
 * - 未注册类型：返回 valid=true + registered=false（渐进式，不阻断）
 */
export function validateEntitySnapshot(
  entityType: string,
  snapshot: unknown,
): SnapshotValidationResult {
  const schema = ENTITY_SNAPSHOT_SCHEMAS[entityType];

  if (!schema) {
    return { valid: true, entityType, registered: false };
  }

  const result = schema.safeParse(snapshot);
  if (result.success) {
    return { valid: true, entityType, registered: true };
  }

  return {
    valid: false,
    entityType,
    registered: true,
    errors: result.error.message,
  };
}
