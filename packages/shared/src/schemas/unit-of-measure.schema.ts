import { z } from 'zod';

export const unitOfMeasureSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  symbol: z.string().nullable(),
  unitGroup: z.string().nullable(),
  description: z.string().nullable(),
  revision: z.number(),
  isActive: z.boolean(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type UnitOfMeasure = z.infer<typeof unitOfMeasureSchema>;
