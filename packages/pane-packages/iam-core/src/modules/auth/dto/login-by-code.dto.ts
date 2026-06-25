import { IsString, IsNotEmpty, IsOptional, IsBoolean, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginByCodeDto {
  @ApiProperty({ description: '手机号' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^1[3-9]\d{9}$/, { message: '请输入有效的手机号码' })
  phone!: string;

  @ApiProperty({ description: '短信验证码' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: '验证码必须为6位数字' })
  code!: string;

  @ApiProperty({ description: '保持登录', required: false })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
