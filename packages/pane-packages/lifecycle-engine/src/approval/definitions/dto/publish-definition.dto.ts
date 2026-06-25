import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * 发布流程定义入参 — Publish FlowDefinition body
 *
 * publish 是状态切换 action，业务上不需要额外字段，
 * 此 DTO 提供可选的备注字段，供后续审计需求预留扩展点。
 * (Publish is a state-transition action; this DTO is structurally empty
 *  but keeps the endpoint compliant with @Body() requirements and
 *  provides a hook for future audit-comment support.)
 */
export class PublishDefinitionDto {
  @ApiPropertyOptional({ description: '发布备注（可选）', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
