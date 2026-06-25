import { IsString, IsOptional, IsBoolean, IsInt, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CharacteristicOptionCreateInput {
  @ApiProperty({ description: '所属特征 ID (FK→characteristics)' })
  @IsString()
  characteristicId!: string;

  @ApiProperty({ description: '选项编码', maxLength: 60 })
  @IsString()
  @MaxLength(60)
  code!: string;

  @ApiProperty({ description: '选项显示标签', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  label!: string;

  @ApiPropertyOptional({ description: '排序号', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '是否默认选中', default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ description: '约束条件 (JSON)' })
  @IsOptional()
  constraints?: Record<string, unknown>;
}

export class CharacteristicOptionUpdateInput {
  @ApiPropertyOptional({ description: '选项显示标签', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '是否默认选中' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ description: '约束条件 (JSON)' })
  @IsOptional()
  constraints?: Record<string, unknown> | null;
}
