import { IsString, MinLength, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SaveUserMenuPermissionDto } from './save-user-menu-permission.dto';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  username?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  realName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  status?: string;

  /**
   * 用户级菜单权限（user-level menu permissions）
   *
   * 传入后由 UsersService.update 调用 UserMenuPermissionsService.batchSave 全量替换。
   * 需要同时走 membership 选择逻辑（默认取该用户唯一有效成员身份）。
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveUserMenuPermissionDto)
  permissions?: SaveUserMenuPermissionDto[];
}
