import { z } from 'zod';

/** 属性角色枚举 */
const characteristicRoleEnum = z.enum(['FIXED', 'VARIANT', 'DERIVED']);

/** 选项来源类型枚举 */
const optionSourceTypeEnum = z.enum(['STATIC', 'ITEM_CATEGORY', 'OPERATION_CATEGORY']);

/** 属性定义 - 完整 schema（全局属性库） */
export const characteristicSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  dataType: z.string(),
  unitId: z.string().nullable().optional(),
  unitRef: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable().optional(),
  allowedRoles: z.array(characteristicRoleEnum).default(['FIXED', 'VARIANT']),
  defaultRole: characteristicRoleEnum.nullable().optional(),
  derivedFormula: z.string().max(1000).nullable().optional(),
  dependsOnCodes: z.array(z.string()).default([]),
  formulaDescription: z.string().nullable().optional(),
  visibilityRule: z.any().nullable().optional(),
  optionSourceType: optionSourceTypeEnum.nullable().optional(),
  optionSourceItemCategoryId: z.string().nullable().optional(),
  optionSourceOperationTypeCode: z.string().nullable().optional(),
  sortOrder: z.number(),
  revision: z.number(),
  isActive: z.boolean(),
  description: z.string().nullable(),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
  precision: z.number().min(0).max(10).nullable().optional(),
  pattern: z.string().max(200).nullable().optional(),
  maxLength: z.number().min(1).nullable().optional(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type Characteristic = z.infer<typeof characteristicSchema>;

/** 属性定义 - 创建 schema */
export const createCharacteristicSchema = z.object({
  code: z.string().max(60, '属性编码最多60个字符').optional().or(z.literal('')),
  name: z.string().min(1, '请输入属性名称').max(60, '属性名称最多60个字符'),
  dataType: z.string().min(1, '请选择数据类型'),
  unitId: z.string().nullable().optional(),
  allowedRoles: z.array(characteristicRoleEnum).min(1, '至少允许一种角色'),
  defaultRole: characteristicRoleEnum.nullable().optional(),
  derivedFormula: z.string().max(1000).nullable().optional(),
  dependsOnCodes: z.array(z.string()).default([]),
  formulaDescription: z.string().nullable().optional(),
  visibilityRule: z.any().nullable().optional(),
  optionSourceType: optionSourceTypeEnum.nullable().optional(),
  optionSourceItemCategoryId: z.string().nullable().optional(),
  optionSourceOperationTypeCode: z.string().nullable().optional(),
  sortOrder: z.number().min(0, '排序号不能小于0').optional().default(0),
  isActive: z.boolean().optional().default(true),
  description: z.string().nullable().optional(),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
  precision: z.number().min(0).max(10).nullable().optional(),
  pattern: z.string().max(200).nullable().optional(),
  maxLength: z.number().min(1).nullable().optional(),
}).refine(
  (data) => {
    if (data.defaultRole && !data.allowedRoles.includes(data.defaultRole)) {
      return false;
    }
    return true;
  },
  { message: '默认角色必须在允许的角色列表中', path: ['defaultRole'] },
).refine(
  (data) => {
    if (!data.allowedRoles.includes('DERIVED') && data.derivedFormula) {
      return false;
    }
    return true;
  },
  { message: '未启用派生角色时不能设置公式模板', path: ['derivedFormula'] },
);

export type CreateCharacteristic = z.infer<typeof createCharacteristicSchema>;

/** 属性定义 - 更新 schema */
export const updateCharacteristicSchema = z.object({
  code: z.string().max(60, '属性编码最多60个字符').optional().or(z.literal('')),
  name: z.string().min(1, '请输入属性名称').max(60, '属性名称最多60个字符').optional(),
  dataType: z.string().min(1, '请选择数据类型').optional(),
  unitId: z.string().nullable().optional(),
  allowedRoles: z.array(characteristicRoleEnum).min(1, '至少允许一种角色').optional(),
  defaultRole: characteristicRoleEnum.nullable().optional(),
  derivedFormula: z.string().max(1000).nullable().optional(),
  dependsOnCodes: z.array(z.string()).optional(),
  formulaDescription: z.string().nullable().optional(),
  visibilityRule: z.any().nullable().optional(),
  optionSourceType: optionSourceTypeEnum.nullable().optional(),
  optionSourceItemCategoryId: z.string().nullable().optional(),
  optionSourceOperationTypeCode: z.string().nullable().optional(),
  sortOrder: z.number().min(0, '排序号不能小于0').optional(),
  isActive: z.boolean().optional(),
  description: z.string().nullable().optional(),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
  precision: z.number().min(0).max(10).nullable().optional(),
  pattern: z.string().max(200).nullable().optional(),
  maxLength: z.number().min(1).nullable().optional(),
});

export type UpdateCharacteristic = z.infer<typeof updateCharacteristicSchema>;
