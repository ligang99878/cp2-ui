import { IsArray, IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FlowScope } from '../../common/constants';

/**
 * 创建流程定义入参 — Create FlowDefinition input
 *
 * 设计要点：
 *   - tenantId 不在请求体中传入，由后端从 request.tenantContext 注入
 *   - status 默认 DRAFT，由 publish 端点单独切换
 *   - modelJson / designerJson 由前端流程设计器输出
 */
export class CreateDefinitionDto {
  @ApiProperty({ description: '流程编码（租户内可有多个版本）', maxLength: 60 })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  flowCode!: string;

  @ApiProperty({ description: '流程名称', maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: '流程描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: '关联业务类型，例如 ITEM / BOM / LEAVE / EXPENSE', maxLength: 60 })
  @IsString()
  @MaxLength(60)
  businessType!: string;

  @ApiPropertyOptional({
    description: '作用域（PLATFORM=平台模板 / TENANT=租户实例）',
    enum: FlowScope,
    default: FlowScope.TENANT,
  })
  @IsOptional()
  @IsEnum(FlowScope)
  scope?: FlowScope;

  @ApiPropertyOptional({ description: '源模板 ID（自平台模板克隆时记录）' })
  @IsOptional()
  @IsString()
  sourceTemplateId?: string;

  @ApiProperty({ description: '完整执行模型快照（运行时使用）', type: 'object', additionalProperties: true })
  @IsObject()
  modelJson!: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'React Flow 设计器原始数据', type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  designerJson?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: '关联页面 URL 配置：{ formPageUrl, detailPageUrl, listPageUrl }',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  formConfig?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: '回调配置：{ onApproved, eventName }',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  callbackConfig?: Record<string, unknown>;

  /** 节点 / 跳转 / 审批人配置（结构化数据，与 modelJson 保持一致） */
  @ApiPropertyOptional({ description: '节点列表（与 modelJson.nodes 保持一致，可选；后端在保存时会拆分写入 flow_nodes 表）' })
  @IsOptional()
  @IsArray()
  nodes?: unknown[];

  @ApiPropertyOptional({ description: '跳转关系列表（与 modelJson.transitions 保持一致）' })
  @IsOptional()
  @IsArray()
  transitions?: unknown[];
}
