import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * 克隆流程定义入参 — Clone FlowDefinition body
 *
 * clone 是从平台模板复制的 action，业务上不需要额外字段，
 * 此 DTO 提供可选的别名字段，供前端自定义克隆后名称。
 * (Clone is an action endpoint; this DTO is structurally minimal
 *  but keeps the endpoint compliant with @Body() requirements and
 *  provides a hook for optional rename-on-clone support.)
 */
export class CloneDefinitionDto {
  @ApiPropertyOptional({ description: '克隆后的流程名称（可选，不传则沿用模板名）', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;
}
