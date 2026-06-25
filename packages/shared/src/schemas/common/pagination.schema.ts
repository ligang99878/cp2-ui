/**
 * Pagination Schema（通用分页请求/响应 Schema）
 *
 * 统一分页参数定义，前后端共用。
 */

import { z } from 'zod';

/**
 * 分页请求参数 Schema
 */
export const PaginationQuerySchema = z.object({
  /** 页码（从 1 开始） */
  page: z.coerce.number().int().min(1).default(1),
  /** 每页条数 */
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
  /** 排序字段（可选） */
  sortBy: z.string().optional(),
  /** 排序方向（可选） */
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

/**
 * 分页响应元数据 Schema
 */
export const PaginationMetaSchema = z.object({
  /** 总记录数 */
  total: z.number().int().min(0),
  /** 当前页码 */
  page: z.number().int().min(1),
  /** 每页条数 */
  pageSize: z.number().int().min(1),
  /** 总页数 */
  totalPages: z.number().int().min(0),
});

export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

/**
 * 分页响应工厂函数 — 包装任意数据 Schema 为分页响应格式
 */
export const createPaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    data: z.array(itemSchema),
    meta: PaginationMetaSchema,
  });
