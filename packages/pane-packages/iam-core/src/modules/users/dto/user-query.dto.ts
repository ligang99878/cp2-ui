import { IsOptional, IsString, IsIn, IsArray, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '@pane/server-core';
import { ROLE_SCOPES } from '../../../shared';

const SORTABLE_FIELDS = ['username', 'realName', 'email', 'status', 'createdAt', 'updatedAt'];
const SCOPE_VALUES = Object.values(ROLE_SCOPES);

export class UserQueryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  realName?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]))
  roleIds?: string[];

  /**
   * 按角色 scope 过滤用户：platform / tenant / partner。
   * 通过 memberships -> memberRoles -> role.scope 关联过滤。
   */
  @IsOptional()
  @IsIn(SCOPE_VALUES)
  scope?: string;

  @IsOptional()
  @IsIn(SORTABLE_FIELDS)
  declare sortBy?: string;
}
