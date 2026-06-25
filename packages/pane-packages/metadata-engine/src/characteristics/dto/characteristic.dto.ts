import { IsString, IsOptional, IsBoolean, IsInt, IsArray, IsNumber, IsIn, IsObject, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CharacteristicCreateInput {
  @ApiPropertyOptional({ description: '特征编码（不填则自动生成）', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  code?: string;

  @ApiProperty({ description: '特征名称', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ description: '数据类型 (STRING|NUMBER|BOOLEAN|ENUM|DATE|FORMULA)', maxLength: 20 })
  @IsString()
  @MaxLength(20)
  dataType!: string;

  @ApiPropertyOptional({ description: '关联计量单位 ID (FK→units_of_measure)' })
  @IsOptional()
  @IsString()
  unitId?: string;

  @ApiPropertyOptional({ description: '归属物料分类 ID' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ description: '是否派生特征', default: false })
  @IsOptional()
  @IsBoolean()
  isDerived?: boolean;

  @ApiPropertyOptional({ description: '派生公式表达式' })
  @IsOptional()
  @IsString()
  formulaExpression?: string;

  @ApiPropertyOptional({ description: '依赖的其他特征 code 数组' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dependsOn?: string[];

  @ApiPropertyOptional({ description: '可见性规则 (JSON)' })
  @IsOptional()
  visibilityRule?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '校验规则 (JSON)' })
  @IsOptional()
  validation?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '默认值', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  defaultValue?: string;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '排序号', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '扩展属性 (JSON)' })
  @IsOptional()
  extensions?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '允许的绑定角色列表', default: ['FIXED', 'VARIANT'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedRoles?: string[];

  @ApiPropertyOptional({ description: '默认绑定角色', default: 'FIXED', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  defaultRole?: string;
}

export class CharacteristicUpdateInput {
  @ApiPropertyOptional({ description: '特征名称', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: '数据类型', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  dataType?: string;

  @ApiPropertyOptional({ description: '关联计量单位 ID' })
  @IsOptional()
  @IsString()
  unitId?: string | null;

  @ApiPropertyOptional({ description: '归属物料分类 ID' })
  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @ApiPropertyOptional({ description: '是否派生特征' })
  @IsOptional()
  @IsBoolean()
  isDerived?: boolean;

  @ApiPropertyOptional({ description: '派生公式表达式' })
  @IsOptional()
  @IsString()
  formulaExpression?: string | null;

  @ApiPropertyOptional({ description: '依赖的其他特征 code 数组' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dependsOn?: string[];

  @ApiPropertyOptional({ description: '可见性规则 (JSON)' })
  @IsOptional()
  visibilityRule?: Record<string, unknown> | null;

  @ApiPropertyOptional({ description: '校验规则 (JSON)' })
  @IsOptional()
  validation?: Record<string, unknown> | null;

  @ApiPropertyOptional({ description: '默认值' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  defaultValue?: string | null;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: '扩展属性 (JSON)' })
  @IsOptional()
  extensions?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '允许的绑定角色列表' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedRoles?: string[];

  @ApiPropertyOptional({ description: '默认绑定角色', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  defaultRole?: string;
}

/**
 * 平台侧简化创建的选项输入
 */
export class SimpleOptionInput {
  @ApiProperty({ description: '选项显示标签', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  label!: string;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sortOrder?: number;
}

/**
 * 平台侧极简创建输入 —— 运营人员仅提供 name + options，后端自动推导 dataType / code 等字段。
 */
export class PlatformSimpleCharacteristicDto {
  @ApiProperty({ description: '特征名称', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    description: '数据类型；未传则按 options 推导（有→enum，无→string）',
    enum: ['enum', 'string', 'number', 'integer', 'boolean', 'date', 'reference', 'file', 'drawing'],
  })
  @IsOptional()
  @IsIn(['enum', 'string', 'number', 'integer', 'boolean', 'date', 'reference', 'file', 'drawing'])
  dataType?: string;

  @ApiPropertyOptional({ description: '描述', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: '关联计量单位 ID' })
  @IsOptional()
  @IsString()
  unitId?: string;

  @ApiPropertyOptional({ description: '归属物料分类 ID' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sortOrder?: number;

  @ApiPropertyOptional({ description: '是否派生特征', default: false })
  @IsOptional()
  @IsBoolean()
  isDerived?: boolean;

  @ApiPropertyOptional({ description: '派生公式表达式（如 "width * height / 1000000"）' })
  @IsOptional()
  @IsString()
  derivedFormula?: string;

  @ApiPropertyOptional({ description: '公式说明（人类可读）' })
  @IsOptional()
  @IsString()
  formulaDescription?: string;

  @ApiPropertyOptional({ description: '校验规则 (JSON: {min?, max?, pattern?, minLength?, maxLength?})' })
  @IsOptional()
  validation?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '对象引用目标类型（dataType=reference 时必填）' })
  @IsOptional()
  @IsString()
  referenceTarget?: string;

  @ApiPropertyOptional({ description: '对象引用候选过滤条件（仅允许普通键值 JSON）' })
  @IsOptional()
  @IsObject()
  referenceFilter?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '引用展示字段（dataType=reference 时可选；影响 UI 展示，默认 name）' })
  @IsOptional()
  @IsString()
  referenceDisplayField?: string;

  @ApiPropertyOptional({ description: '引用值字段（dataType=reference 时可选；影响保存的值，默认 code）' })
  @IsOptional()
  @IsString()
  referenceValueField?: string;

  @ApiPropertyOptional({ description: '允许使用该特征的角色码列表（存于 extensions）' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedRoles?: string[];

  @ApiPropertyOptional({ description: '选项列表；存在则 dataType 推导为 ENUM，否则为 STRING', type: [SimpleOptionInput] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SimpleOptionInput)
  options?: SimpleOptionInput[];
}
