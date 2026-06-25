import { z } from 'zod';

/** BOM工艺步骤（嵌入BOM内，镜像BomLine）- 完整 schema */
export const bomStepSchema = z.object({
  id: z.string(),
  bomId: z.string(),
  stepNo: z.number(),
  categoryId: z.string().nullable(),
  operationId: z.string().nullable(),
  overrideName: z.string().nullable(),
  isOptional: z.boolean(),
  selectionMode: z.string().nullable(),
  sortOrder: z.number(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type BomStep = z.infer<typeof bomStepSchema>;

/** BOM工艺步骤 - 创建 schema */
export const createBomStepSchema = z.object({
  bomId: z.string().min(1, '请选择所属BOM'),
  stepNo: z.number().min(1, '步骤序号从1开始'),
  categoryId: z.string().nullable().optional(),
  operationId: z.string().nullable().optional(),
  overrideName: z.string().max(60, '名称覆盖最多60个字符').nullable().optional(),
  isOptional: z.boolean().optional().default(false),
  selectionMode: z.string().nullable().optional(),
  sortOrder: z.number().min(0).optional().default(0),
});

export type CreateBomStep = z.infer<typeof createBomStepSchema>;

/** BOM工艺步骤 - 更新 schema */
export const updateBomStepSchema = createBomStepSchema.partial();

export type UpdateBomStep = z.infer<typeof updateBomStepSchema>;
