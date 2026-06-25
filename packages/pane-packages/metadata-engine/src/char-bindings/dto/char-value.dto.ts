import { IsString, IsOptional, IsArray, ValidateNested, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CharValueItemInput {
  @ApiProperty({ description: '特征 ID' })
  @IsString()
  characteristicId!: string;

  @ApiPropertyOptional({ description: '特征值 (null 表示清空)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  value!: string | null;
}

export class BatchSetCharValuesInput {
  @ApiProperty({ description: '实体类型 (ITEM | OPERATION | WORK_CENTER | EQUIPMENT | BOM_LINE | BOM_STEP)' })
  @IsString()
  @MaxLength(20)
  entityType!: string;

  @ApiProperty({ description: '实体 ID' })
  @IsString()
  entityId!: string;

  @ApiProperty({ description: '要设置的特征值列表', type: [CharValueItemInput] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CharValueItemInput)
  values!: CharValueItemInput[];
}

export class ClearCharValueInput {
  @ApiProperty({ description: '实体类型' })
  @IsString()
  @MaxLength(20)
  entityType!: string;

  @ApiProperty({ description: '实体 ID' })
  @IsString()
  entityId!: string;

  @ApiProperty({ description: '特征 ID' })
  @IsString()
  characteristicId!: string;
}
