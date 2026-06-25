import { IsArray, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 更新流程定义入参 — Update FlowDefinition input
 *
 * 仅允许在 DRAFT 状态下整体覆盖。已发布定义需先撤回到 DRAFT 或克隆出新版本再编辑。
 */
export class UpdateDefinitionDto {
  @ApiPropertyOptional({ description: '流程名称', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ description: '流程描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '关联业务类型', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessType?: string;

  @ApiPropertyOptional({ description: '完整执行模型快照', type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  modelJson?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'React Flow 设计器数据', type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  designerJson?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '关联页面 URL 配置', type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  formConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '回调配置', type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  callbackConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '节点列表（更新时整体覆盖）' })
  @IsOptional()
  @IsArray()
  nodes?: unknown[];

  @ApiPropertyOptional({ description: '跳转关系列表（更新时整体覆盖）' })
  @IsOptional()
  @IsArray()
  transitions?: unknown[];
}
