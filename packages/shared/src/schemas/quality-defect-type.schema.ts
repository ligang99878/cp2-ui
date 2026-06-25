import { z } from 'zod';

export const qualityDefectTypeSchema = z.object({
  id: z.string(),
  code: z.string().nullable(),
  name: z.string(),
  severityLevel: z.string().nullable(),
  severity: z.string(),
  description: z.string().nullable(),
  revision: z.number(),
  isActive: z.boolean(),
  extra: z.unknown().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

export type QualityDefectType = z.infer<typeof qualityDefectTypeSchema>;
