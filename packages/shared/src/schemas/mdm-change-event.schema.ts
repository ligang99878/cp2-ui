import { z } from 'zod';

export const mdmChangeEventSchema = z.object({
  id: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  entityCode: z.string().nullable().optional(),
  entityName: z.string().nullable().optional(),
  action: z.string(),
  fromStatus: z.string(),
  toStatus: z.string(),
  revision: z.number(),
  contentHash: z.string().nullable(),
  entitySnapshot: z.unknown().nullable(),
  operatorId: z.string().nullable(),
  operatorName: z.string().nullable(),
  remark: z.string().nullable(),
  createdAt: z.string(),
});

export type MdmChangeEvent = z.infer<typeof mdmChangeEventSchema>;
