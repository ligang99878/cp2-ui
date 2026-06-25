import { z } from 'zod';

export const warehouseTypeSchema = z.object({
  id: z.string(),
  code: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type WarehouseType = z.infer<typeof warehouseTypeSchema>;
