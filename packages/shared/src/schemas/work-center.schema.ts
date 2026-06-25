import { z } from 'zod';

export const workCenterSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type WorkCenter = z.infer<typeof workCenterSchema>;

export const createWorkCenterSchema = z.object({
  code: z.string().min(1, '请输入编码').max(30, '编码最多30个字符'),
  name: z.string().min(1, '请输入名称').max(60, '名称最多60个字符'),
  description: z.string().nullable().optional(),
  sortOrder: z.number().min(0, '排序号不能小于0').optional().default(0),
});

export type CreateWorkCenter = z.infer<typeof createWorkCenterSchema>;

export const updateWorkCenterSchema = createWorkCenterSchema.partial();

export type UpdateWorkCenter = z.infer<typeof updateWorkCenterSchema>;
