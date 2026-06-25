import { z } from 'zod';

export const equipmentSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  workCenterId: z.string().nullable(),
  specification: z.string().nullable(),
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

export type Equipment = z.infer<typeof equipmentSchema>;
