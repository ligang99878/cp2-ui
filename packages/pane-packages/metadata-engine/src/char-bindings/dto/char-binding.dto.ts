import { IsString, IsOptional, IsBoolean, IsInt, IsArray, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CharBindingCreateInput {
  @ApiProperty({ description: '特征 ID (FK→characteristics)' })
  @IsString()
  characteristicId!: string;

  @ApiProperty({ description: '目标实体类型 (ITEM | ITEM_CATEGORY | OPERATION | OPERATION_TYPE)' })
  @IsString()
  @MaxLength(20)
  entityTypeCode!: string;

  @ApiProperty({ description: '目标实体 ID' })
  @IsString()
  instanceId!: string;

  @ApiPropertyOptional({ description: '绑定角色', enum: ['FIXED', 'VARIANT', 'DERIVED'], default: 'FIXED' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ description: '录入方式', enum: ['REQUIRED', 'OPTIONAL', 'READONLY', 'HIDDEN'], default: 'REQUIRED' })
  @IsOptional()
  @IsString()
  inputMode?: string;

  @ApiPropertyOptional({ description: '当前值' })
  @IsOptional()
  @IsString()
  value?: string;

  @ApiPropertyOptional({ description: '是否启用', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: '是否必填', default: false })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: '排序号', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '派生公式（role=DERIVED 时使用）' })
  @IsOptional()
  @IsString()
  derivedFormula?: string;

  @ApiPropertyOptional({ description: '公式依赖的特征 code 数组' })
  @IsOptional()
  @IsArray()
  dependsOnCodes?: string[];

  @ApiPropertyOptional({ description: '公式说明' })
  @IsOptional()
  @IsString()
  formulaDescription?: string;

  @ApiPropertyOptional({ description: '可见性规则覆盖 (JSON)' })
  @IsOptional()
  visibilityRule?: Record<string, unknown>;
}

export class CharBindingUpdateInput {
  @ApiPropertyOptional({ description: '绑定角色' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ description: '录入方式' })
  @IsOptional()
  @IsString()
  inputMode?: string;

  @ApiPropertyOptional({ description: '当前值' })
  @IsOptional()
  @IsString()
  value?: string | null;

  @ApiPropertyOptional({ description: '是否启用' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: '是否必填' })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '派生公式' })
  @IsOptional()
  @IsString()
  derivedFormula?: string | null;

  @ApiPropertyOptional({ description: '公式依赖的特征 code 数组' })
  @IsOptional()
  @IsArray()
  dependsOnCodes?: string[];

  @ApiPropertyOptional({ description: '公式说明' })
  @IsOptional()
  @IsString()
  formulaDescription?: string | null;

  @ApiPropertyOptional({ description: '可见性规则覆盖' })
  @IsOptional()
  visibilityRule?: Record<string, unknown> | null;

  @ApiPropertyOptional({ description: '覆盖默认值' })
  @IsOptional()
  @IsString()
  overrideDefault?: string | null;
}

export class BatchMultiCharBindingInput {
  @ApiProperty({ description: '目标实体 ID 列表' })
  @IsArray()
  @IsString({ each: true })
  instanceIds!: string[];

  @ApiProperty({ description: '目标实体类型' })
  @IsString()
  entityTypeCode!: string;

  @ApiProperty({ description: '要绑定的特征列表' })
  @IsArray()
  characteristics!: Array<{
    characteristicId: string;
    role?: string;
    inputMode?: string;
    sortOrder?: number;
  }>;
}

export class ImportFromCategoryInput {
  @ApiProperty({ description: '目标实体 ID' })
  @IsString()
  instanceId!: string;

  @ApiProperty({ description: '目标实体类型' })
  @IsString()
  entityTypeCode!: string;
}
