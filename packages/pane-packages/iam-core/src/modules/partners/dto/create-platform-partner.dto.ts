import {
  IsString,
  IsOptional,
  IsNotEmpty,
  Matches,
  MaxLength,
  MinLength,
  IsEmail,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 创建合作伙伴 DTO（User-First 模型）
 *
 * 字段语义参考 CreateTenantDto：以 adminPhone 为 User 主键，
 * 创建 PlatformPartner 时自动 findOrCreate IamUser 并绑定为 partner_admin。
 */
export class CreatePlatformPartnerDto {
  /** 合作伙伴名称 */
  @ApiProperty({ description: '合作伙伴名称' })
  @IsString()
  @MaxLength(100)
  name!: string;

  /** 合作伙伴编码（可选，不填则自动生成 PTN 前缀编码） */
  @ApiProperty({ description: '合作伙伴编码（可选）', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  code?: string;

  /** 所属行业 ID（可选） */
  @ApiProperty({ description: '所属行业 ID', required: false })
  @IsOptional()
  @IsString()
  industryId?: string;

  /** 联系人姓名（可选） */
  @ApiProperty({ description: '联系人姓名', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactName?: string;

  /** 联系人邮箱（可选） */
  @ApiProperty({ description: '联系人邮箱', required: false })
  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(100)
  contactEmail?: string;

  /** 管理员手机号（同时作为联系人电话与登录手机号） */
  @ApiProperty({ description: '管理员手机号' })
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  adminPhone!: string;

  /** 管理员真实姓名 */
  @ApiProperty({ description: '管理员真实姓名' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  adminRealName!: string;

  /** 管理员登录密码（必填，最少 8 位，需包含字母与数字） */
  @ApiProperty({ description: '管理员登录密码（最少 8 位，需包含字母与数字）' })
  @IsString()
  @IsNotEmpty({ message: '管理员密码不能为空' })
  @MinLength(8, { message: '密码至少 8 位' })
  @MaxLength(100)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: '密码需同时包含字母与数字' })
  adminPassword!: string;

  /** 可选用户名，默认用手机号 */
  @ApiProperty({ description: '管理员登录用户名（可选）', required: false })
  @IsOptional()
  @IsString()
  adminUsername?: string;
}
