/**
 * Lifecycle Action DTO — 生命周期操作参数。
 */

import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';

export class ArchiveInput {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsString()
  replacementId?: string;
}

export class BatchDeleteInput {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
