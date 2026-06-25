import { IsString, MinLength, IsOptional, IsNotEmpty, Matches, IsArray, IsUUID, ArrayNotEmpty } from 'class-validator';

export class CreateUserDto {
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

  @IsString()
  @IsNotEmpty({ message: '验证码不能为空' })
  @Matches(/^\d{6}$/, { message: '验证码必须为6位数字' })
  phoneVerificationCode!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @ArrayNotEmpty({ message: '至少需要分配一个角色' })
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds!: string[];
}
