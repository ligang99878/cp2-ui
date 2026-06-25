/**
 * 特征绑定 Zod Schema。
 *
 * 由 class-validator DTO（char-binding.dto.ts）等价转换而来，
 * 字段语义、可选性、nullable 与原 DTO 严格对齐。
 *
 * 前后端共享：
 * - 后端 Hono 路由用于请求体校验（zodBody）；
 * - 前端表单用于客户端校验与类型推导。
 *
 * 导出 Zod schema 实例与 z.infer 推导的 TypeScript 类型。
 */
import { z } from 'zod';

// ─── 创建绑定 ────────────────────────────────────────────────────────────────

export const CharBindingCreateSchema = z.object({
  /** 特征 ID (FK→characteristics) */
  characteristicId: z.string().min(1, 'characteristicId 不能为空'),
  /** 目标实体类型 (ITEM | ITEM_CATEGORY | OPERATION | OPERATION_TYPE) */
  entityTypeCode: z.string().min(1, 'entityTypeCode 不能为空').max(20),
  /** 目标实体 ID */
  instanceId: z.string().min(1, 'instanceId 不能为空'),
  /** 绑定角色 (FIXED | VARIANT | DERIVED)，默认 FIXED */
  role: z.string().optional(),
  /** 录入方式 (REQUIRED | OPTIONAL | READONLY | HIDDEN)，默认 REQUIRED */
  inputMode: z.string().optional(),
  /** 当前值 */
  value: z.string().optional(),
  /** 是否启用，默认 true */
  isActive: z.boolean().optional(),
  /** 是否必填，默认 false */
  isRequired: z.boolean().optional(),
  /** 排序号，默认 0 */
  sortOrder: z.number().int().min(0).optional(),
  /** 派生公式（role=DERIVED 时使用） */
  derivedFormula: z.string().optional(),
  /** 公式依赖的特征 code 数组 */
  dependsOnCodes: z.array(z.string()).optional(),
  /** 公式说明 */
  formulaDescription: z.string().optional(),
  /** 可见性规则覆盖 (JSON) */
  visibilityRule: z.record(z.unknown()).optional(),
});

export type CharBindingCreateInput = z.infer<typeof CharBindingCreateSchema>;

// ─── 更新绑定 ────────────────────────────────────────────────────────────────

export const CharBindingUpdateSchema = z.object({
  /** 绑定角色 */
  role: z.string().optional(),
  /** 录入方式 */
  inputMode: z.string().optional(),
  /** 当前值（可置 null 清除） */
  value: z.string().nullable().optional(),
  /** 是否启用 */
  isActive: z.boolean().optional(),
  /** 是否必填 */
  isRequired: z.boolean().optional(),
  /** 排序号 */
  sortOrder: z.number().int().min(0).optional(),
  /** 派生公式（可置 null 清除） */
  derivedFormula: z.string().nullable().optional(),
  /** 公式依赖的特征 code 数组 */
  dependsOnCodes: z.array(z.string()).optional(),
  /** 公式说明（可置 null 清除） */
  formulaDescription: z.string().nullable().optional(),
  /** 可见性规则覆盖（可置 null 清除） */
  visibilityRule: z.record(z.unknown()).nullable().optional(),
  /** 覆盖默认值（可置 null 清除） */
  overrideDefault: z.string().nullable().optional(),
});

export type CharBindingUpdateInput = z.infer<typeof CharBindingUpdateSchema>;

// ─── 批量多对多绑定 ──────────────────────────────────────────────────────────

export const BatchMultiCharBindingSchema = z.object({
  /** 目标实体 ID 列表 */
  instanceIds: z.array(z.string()).min(1, 'instanceIds 不能为空'),
  /** 目标实体类型 */
  entityTypeCode: z.string().min(1, 'entityTypeCode 不能为空'),
  /** 要绑定的特征列表 */
  characteristics: z
    .array(
      z.object({
        characteristicId: z.string(),
        role: z.string().optional(),
        inputMode: z.string().optional(),
        sortOrder: z.number().optional(),
      }),
    )
    .min(1, 'characteristics 不能为空'),
});

export type BatchMultiCharBindingInput = z.infer<typeof BatchMultiCharBindingSchema>;

// ─── 从分类导入 ──────────────────────────────────────────────────────────────

export const ImportFromCategorySchema = z.object({
  /** 目标实体 ID */
  instanceId: z.string().min(1, 'instanceId 不能为空'),
  /** 目标实体类型 */
  entityTypeCode: z.string().min(1, 'entityTypeCode 不能为空'),
});

export type ImportFromCategoryInput = z.infer<typeof ImportFromCategorySchema>;
