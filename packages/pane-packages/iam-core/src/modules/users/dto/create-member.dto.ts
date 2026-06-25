import { IsString, MinLength, IsOptional, IsNotEmpty, Matches } from 'class-validator';

export class CreateMemberDto {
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

}
