import { z } from 'zod';
import { formulaVariablesSchema } from './formula-variable.schema';

export const bomLineSchema = z.object({
  id: z.string(),
  bomId: z.string(),
  lineType: z.string(),
  lineNumber: z.number(),
  itemId: z.string().nullable(),
  categoryId: z.string().nullable(),
  quantity: z.number(),
  unitId: z.string().nullable(),
  scrapRate: z.number().nullable(),
  issueWarehouseId: z.string().nullable(),
  isKeyComponent: z.boolean(),
  isOptional: z.boolean().nullable(),
  selectionCondition: z.unknown().nullable(),
  formulaExpression: z.string().nullable(),
  variables: formulaVariablesSchema,
  remark: z.string().nullable(),
  extra: z.unknown().nullable(),
  unitCost: z.number().nullable().optional(),
  estimatedCost: z.number().nullable().optional(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
  bomStepId: z.string(),
  segment: z.string().nullable(),
  calculatedResult: z.number().nullable(),
});

export type BomLine = z.infer<typeof bomLineSchema>;
