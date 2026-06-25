import { z } from 'zod';

export const itemSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  commonName: z.string().nullable(),
  categoryId: z.string(),
  baseUnitId: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type Item = z.infer<typeof itemSchema>;
