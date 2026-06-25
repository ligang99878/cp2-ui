import { z } from 'zod';

export const bomSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string().nullable().optional(),
  itemId: z.string().nullable().optional(),
  itemCategoryId: z.string().nullable().optional(),

  description: z.string().nullable().optional(),
  bomType: z.string(),
  parentBomId: z.string().nullable().optional(),
  revision: z.number(),
  isActive: z.boolean(),
  isPreferred: z.union([z.boolean(), z.string()]).optional(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type Bom = z.infer<typeof bomSchema>;
