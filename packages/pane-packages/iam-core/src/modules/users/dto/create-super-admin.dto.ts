import {
  IsString,
  MinLength,
  IsNotEmpty,
  Matches,
  IsOptional,
  IsIn,
  ValidateIf,
} from 'class-validator';
import { ROLE_SCOPES } from '../../../shared';

export class CreateSuperAdminDto {
  @IsString()
  @MinLength(1)
  username!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsOptional()
  @IsString()
  realName?: string;

  @IsNotEmpty({ message: '手机号不能为空' })
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  phone!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsString()
  @IsIn([ROLE_SCOPES.PLATFORM, ROLE_SCOPES.TENANT, ROLE_SCOPES.PARTNER], {
    message: 'scope 必须为 platform、tenant 或 partner',
  })
  scope!: string;

  /**
   * 目标租户 ID
   * 当 scope 不是 platform 时必填（tenant/partner 超管必须归属某个租户）。
   * platform 超管为系统预置，不允许通过 API 创建，因此此字段不要求填写。
   */
  @ValidateIf((o: CreateSuperAdminDto) => o.scope !== ROLE_SCOPES.PLATFORM)
  @IsString()
  @IsNotEmpty({ message: '非平台身份必须提供 tenantId' })
  tenantId?: string;

}
