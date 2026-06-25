import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
  IsOptional,
  IsEmail,
  IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 新建租户成员 DTO（Data Transfer Object，数据传输对象）
 *
 * 租户管理员通过此 DTO 同时创建用户账号并关联当前租户。
 * 对应接口：POST /mdm/tenant-memberships
 */
export class CreateTenantMemberDto {
  @ApiProperty({ description: '用户名，3-60字符，仅字母/数字/下划线/连字符', example: 'zhang_san' })
  @IsNotEmpty({ message: '用户名不能为空' })
  @IsString()
  @MinLength(3, { message: '用户名至少3个字符' })
  @MaxLength(60, { message: '用户名最多60个字符' })
  @Matches(/^[a-zA-Z0-9_-]+$/, { message: '用户名仅允许字母、数字、下划线、连字符' })
  username!: string;

  @ApiProperty({ description: '密码，6-100字符', example: 'Abc@123456' })
  @IsNotEmpty({ message: '密码不能为空' })
  @IsString()
  @MinLength(6, { message: '密码至少6个字符' })
  @MaxLength(100, { message: '密码最多100个字符' })
  password!: string;

  @ApiProperty({ description: '中国手机号', example: '13812345678' })
  @IsNotEmpty({ message: '手机号不能为空' })
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  phone!: string;

  @ApiPropertyOptional({ description: '真实姓名，最多60字符', example: '张三' })
  @IsOptional()
  @IsString()
  @MaxLength(60, { message: '真实姓名最多60个字符' })
  realName?: string;

  @ApiPropertyOptional({ description: '邮箱', example: 'zhang@example.com' })
  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string;

  @ApiPropertyOptional({ description: '角色ID数组（预留，当前版本暂不生效）', type: [String] })
  @IsOptional()
  @IsArray({ message: 'roleIds 必须是数组' })
  @IsString({ each: true, message: '每个角色ID必须是字符串' })
  roleIds?: string[];
}
