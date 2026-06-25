import { z } from 'zod';

// Prisma Decimal 序列化为 string，需要兼容 number | string
const decimalField = z.union([z.number(), z.string()]).nullable();

/** 工序定义 - 完整 schema（扁平字典，无树形结构） */
export const operationSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  workCenterId: z.string().nullable(),
  standardLaborHours: decimalField,
  standardMachineHours: decimalField,
  costRatePerHour: decimalField,
  description: z.string().nullable(),
  sortOrder: z.number(),
  revision: z.number(),
  isActive: z.boolean(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type Operation = z.infer<typeof operationSchema>;

/** 工序定义 - 创建 schema */
export const createOperationSchema = z.object({
  code: z.string().max(30, '工序编码最多30个字符').optional().or(z.literal('')),
  name: z.string().min(1, '请输入工序名称').max(60, '工序名称最多60个字符'),
  workCenterId: z.string().nullable().optional(),
  standardLaborHours: z.union([z.number(), z.string()]).nullable().optional(),
  standardMachineHours: z.union([z.number(), z.string()]).nullable().optional(),
  costRatePerHour: z.union([z.number(), z.string()]).nullable().optional(),
  description: z.string().nullable().optional(),
  sortOrder: z.number().min(0, '排序号不能小于0').optional().default(0),
  isActive: z.boolean().optional().default(true),
  extra: z.unknown().nullable().optional(),
});

export type CreateOperation = z.infer<typeof createOperationSchema>;

/** 工序定义 - 更新 schema */
export const updateOperationSchema = createOperationSchema.partial();

export type UpdateOperation = z.infer<typeof updateOperationSchema>;
