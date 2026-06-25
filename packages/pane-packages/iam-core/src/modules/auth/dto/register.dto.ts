import { IsString, MinLength, IsOptional, IsEmail, IsUUID } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(1)
  username!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsOptional()
  @IsString()
  realName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsUUID()
  tenantId!: string;
}
