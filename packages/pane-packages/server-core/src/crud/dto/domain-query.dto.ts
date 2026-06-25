/**
 * Domain Query DTO — 标准化域查询参数。
 *
 * 支持三种数据访问模式：
 * - 分页列表：默认模式，pageSize ∈ [1, 200]
 * - 全量加载：all=true，用于树结构、下拉选择器等场景，硬上限 2000 条
 * - 仅计数：countOnly=true，只返回 total 计数，不返回数据记录
 */

import { IsOptional, IsInt, Min, Max, IsString, IsIn, IsBoolean } from 'class-validator';
import { Type, Transform } from 'class-transformer';

/**
 * PublishStatus 允许值常量。
 * 与 Prisma schema 中的 enum PublishStatus 保持一致。
 *
 * 注意：server-core 作为平台基础包，不直接 import @prisma/client 的生成枚举（generated enum）。
 * 原因：pnpm 严格隔离（strict isolation）模式下，Node 模块解析从 .pnpm/.../@prisma/client/
 * 向上首先命中 .pnpm 内的 .prisma/client（Prisma postinstall 写的 stub，不含 schema 枚举），
 * 不会继续上溯到 monorepo 根 node_modules/.prisma/client（schema 生成的完整产物）。
 * 直接定义为字符串字面量联合（string literal union），与 schema 契约保持值一致。
 */
const PUBLISH_STATUS_VALUES = ['DRAFT', 'PUBLISHED', 'ARCHIVED', 'DEPRECATED'] as const;
export type PublishStatus = (typeof PUBLISH_STATUS_VALUES)[number];

export class DomainQueryInput {
  /**
   * 全量加载模式。
   * 传 all=true 时忽略 page/pageSize，返回全部记录（硬上限 2000）。
   */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  all?: boolean;

  /**
   * 仅计数模式。
   * 传 countOnly=true 时只返回 { data: [], meta: { total } }，跳过数据查询。
   */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  countOnly?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @IsIn(PUBLISH_STATUS_VALUES)
  publishStatus?: PublishStatus;
}
