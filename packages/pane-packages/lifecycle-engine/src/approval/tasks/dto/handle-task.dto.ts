import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 处理审批任务入参 — Handle FlowTask input
 *
 * 同时复用于 approve / reject / delegate 三个端点：
 *   - approve / reject：comment 可选
 *   - delegate：必须指定 delegateTo
 */
export class HandleTaskDto {
  @ApiPropertyOptional({ description: '审批意见', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;

  @ApiPropertyOptional({
    description: '转办目标用户 ID（仅 delegate 端点必填）',
    maxLength: 26,
  })
  @IsOptional()
  @IsString()
  @MaxLength(26)
  delegateTo?: string;

  @ApiPropertyOptional({
    description: '加签用户 ID 列表（仅 add-sign 端点必填，预留）',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  addSignUserIds?: string[];
}

/**
 * 通过/驳回任务入参（保留独立类，便于 Swagger 文档区分）
 */
export class ApproveTaskDto extends HandleTaskDto {
  @ApiProperty({ description: '审批意见（建议必填以便审计）', required: false })
  declare comment?: string;
}

export class RejectTaskDto extends HandleTaskDto {
  @ApiProperty({ description: '驳回意见（建议必填以便审计）', required: false })
  declare comment?: string;
}

export class DelegateTaskDto extends HandleTaskDto {
  @ApiProperty({ description: '转办目标用户 ID（必填）', maxLength: 26 })
  @IsString()
  @MaxLength(26)
  declare delegateTo: string;
}
