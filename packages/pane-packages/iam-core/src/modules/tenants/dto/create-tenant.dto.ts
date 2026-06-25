import { IsString, IsOptional, IsNotEmpty, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTenantDto {
  /** 租户名称/企业名称 */
  @IsString()
  @MaxLength(100)
  name!: string;

  /** 租户编码（可选，不填则自动生成） */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  code?: string;

  /** 管理员手机号 */
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  adminPhone!: string;

  /** 管理员真实姓名 */
  @IsString()
  @MaxLength(60)
  adminRealName!: string;

  /** 手机验证码 */
  @IsString()
  @Matches(/^\d{6}$/, { message: '验证码必须是6位数字' })
  verificationCode!: string;

  /** 管理员登录密码（必填，最少 8 位，需包含字母与数字） */
  @ApiProperty({ description: '管理员登录密码（最少 8 位，需包含字母与数字）' })
  @IsString()
  @IsNotEmpty({ message: '管理员密码不能为空' })
  @MinLength(8, { message: '密码至少 8 位' })
  @MaxLength(100)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: '密码需同时包含字母与数字' })
  adminPassword!: string;

  /** 可选用户名，默认用手机号 */
  @IsOptional()
  @IsString()
  adminUsername?: string;
}
