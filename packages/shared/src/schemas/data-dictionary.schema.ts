import { z } from 'zod';

export const dataDictionarySchema = z.object({
  id: z.string(),
  tableName: z.string(),
  tableDisplayName: z.string().nullable(),
  columnName: z.string(),
  displayName: z.string(),
  description: z.string().nullable(),
  dataType: z.string(),
  isRequired: z.boolean(),
  isForeignKey: z.boolean(),
  fkReference: z.string().nullable(),
  businessRule: z.string().nullable(),
  enumValues: z.string().nullable(),
  isa95Term: z.string().nullable(),
  sortOrder: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type DataDictionary = z.infer<typeof dataDictionarySchema>;
