import { z } from 'zod';

/** 属性选项 - 完整 schema */
export const characteristicOptionSchema = z.object({
  id: z.string(),
  characteristicId: z.string(),
  valueCode: z.string(),
  valueDisplay: z.string(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  enableDrawing: z.boolean().default(false),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type CharacteristicOption = z.infer<typeof characteristicOptionSchema>;

/** 属性选项 - 创建 schema
 *
 * 双模式自动生成：
 * - 数值模式（integer/number + 有 unitId）：用户输入 value（数值），后端生成 valueCode=数值, valueDisplay=数值+单位code
 * - 文本模式（其他 dataType）：用户输入 value（显示名），后端生成 valueCode=OPT-NNN, valueDisplay=用户输入
 * - 向后兼容：若同时传入 valueCode + valueDisplay，跳过自动生成
 */
export const createCharacteristicOptionSchema = z.object({
  characteristicId: z.string().min(1, '请选择所属属性'),
  /** 用户输入值（新模式：数值型输数字，文本型输显示名） */
  value: z.string().max(60, '值最多60个字符').optional(),
  /** 值编码（向后兼容，自动生成时可不传） */
  valueCode: z.string().max(60, '值编码最多60个字符').optional(),
  /** 显示名称（向后兼容，自动生成时可不传） */
  valueDisplay: z.string().max(60, '显示名称最多60个字符').optional(),
  sortOrder: z.number().min(0, '排序号不能小于0').optional(),
  isActive: z.boolean().optional().default(true),
  enableDrawing: z.boolean().optional().default(false),
});

export type CreateCharacteristicOption = z.infer<typeof createCharacteristicOptionSchema>;

/** 属性选项 - 更新 schema */
export const updateCharacteristicOptionSchema = createCharacteristicOptionSchema.partial();

export type UpdateCharacteristicOption = z.infer<typeof updateCharacteristicOptionSchema>;
