import { z } from 'zod';

export const itemCategorySchema = z.object({
  id: z.string(),

  code: z.string().nullable(),
  name: z.string(),
  parentId: z.string().nullable(),
  level: z.number(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ItemCategory = z.infer<typeof itemCategorySchema>;
