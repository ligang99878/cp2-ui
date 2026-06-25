import { z } from 'zod';

/**
 * 表信息（/data-dictionary/tables 返回的数组元素）
 */
export const tableInfoSchema = z.object({
  tableName: z.string(),
  tableComment: z.string().nullable(),
  domain: z.string(),
  domainOrder: z.number(),
}).passthrough();

export type TableInfo = z.infer<typeof tableInfoSchema>;

/**
 * 列信息（/data-dictionary/columns 返回的数组元素）
 */
export const columnInfoSchema = z.object({
  columnName: z.string(),
  columnComment: z.string().nullable(),
  dataType: z.string(),
  isNullable: z.string(),
  columnDefault: z.string().nullable(),
  characterMaximumLength: z.number().nullable(),
  ordinalPosition: z.number(),
}).passthrough();

export type ColumnInfo = z.infer<typeof columnInfoSchema>;

/**
 * 关系信息（/data-dictionary/relations 返回的数组元素）
 */
export const relationInfoSchema = z.object({
  sourceTable: z.string(),
  sourceModel: z.string(),
  sourceField: z.string(),
  sourceColumn: z.string(),
  targetTable: z.string(),
  targetModel: z.string(),
  relationType: z.enum(['1:1', '1:N', 'N:1']),
  description: z.string(),
}).passthrough();

export type RelationInfo = z.infer<typeof relationInfoSchema>;

/**
 * 批量字段信息（/data-dictionary/columns-batch 返回的结构）
 * key = 表名, value = 该表的字段数组
 */
export const batchColumnsSchema = z.record(z.string(), z.array(columnInfoSchema));
export type BatchColumns = z.infer<typeof batchColumnsSchema>;
