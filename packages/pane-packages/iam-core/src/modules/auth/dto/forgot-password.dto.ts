import { IsString, IsNotEmpty, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordSendCodeDto {
  @ApiProperty({ description: '注册时使用的手机号' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^1[3-9]\d{9}$/, { message: '请输入有效的手机号码' })
  phone!: string;
}

export class ForgotPasswordResetDto {
  @ApiProperty({ description: '手机号' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^1[3-9]\d{9}$/, { message: '请输入有效的手机号码' })
  phone!: string;

  @ApiProperty({ description: '短信验证码' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({ description: '新密码（最少6字符）' })
  @IsString()
  @MinLength(6, { message: '密码长度不少于6位' })
  newPassword!: string;
}
