import { IsString, IsOptional, IsArray, IsObject, ValidateNested, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 单条「用户级菜单权限」保存项 DTO（user-level menu permission save item）。
 *
 * 与 SaveRoleMenuPermissionDto 形状保持一致 —— 用户级权限记录字段与
 * 角色级 (role-level) 一致，仅绑定主体不同（成员身份 membershipId 替代 roleId）。
 */
export class SaveUserMenuPermissionDto {
  @ApiProperty({ description: '系统编码', example: 'iam' })
  @IsString()
  systemCode!: string;

  @ApiProperty({ description: '菜单编码', example: 'users' })
  @IsString()
  menuCode!: string;

  @ApiPropertyOptional({
    description: '菜单授权模式',
    example: 'inherit',
    enum: ['deny_all', 'grant_selected', 'inherit', 'revoke_selected', 'allow_all'],
  })
  @IsOptional()
  @IsIn(['deny_all', 'grant_selected', 'inherit', 'revoke_selected', 'allow_all'])
  mode?: string;

  @ApiPropertyOptional({
    description: '操作权限 JSON（operations）: {"view":"allow","create":"deny","update":"inherit"}',
    example: { view: 'allow', create: 'deny' },
  })
  @IsOptional()
  @IsObject()
  operations?: Record<string, string>;

  @ApiPropertyOptional({
    description: '数据过滤器权限 JSON（dataFilters）: {"other_users_data":"deny"}',
    example: { other_users_data: 'deny' },
  })
  @IsOptional()
  @IsObject()
  dataFilters?: Record<string, string>;

  @ApiPropertyOptional({
    description: '列权限 JSON（columns）: {"phone":"deny","email":"deny"}',
    example: { name: 'allow', phone: 'deny' },
  })
  @IsOptional()
  @IsObject()
  columns?: Record<string, string>;
}

/**
 * 批量保存用户菜单权限请求 DTO（batch save user menu permissions）。
 */
export class BatchSaveUserMenuPermissionsDto {
  @ApiProperty({ description: '租户 ID（tenantId）' })
  @IsString()
  tenantId!: string;

  @ApiProperty({ type: [SaveUserMenuPermissionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveUserMenuPermissionDto)
  permissions!: SaveUserMenuPermissionDto[];
}
