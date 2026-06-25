import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '@pane/server-core';

export class OperationLogQueryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsString()
  module?: string;

  @IsOptional()
  @IsString()
  targetType?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}
