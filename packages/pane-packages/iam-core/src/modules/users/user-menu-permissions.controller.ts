import { Controller, Get, Post, Param, Body, HttpCode } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Permissions, SkipTenantGuard, CurrentUser } from '@pane/server-core';
import type { RequestUser } from '@pane/server-core';
import { UserMenuPermissionsService } from './user-menu-permissions.service';
import { BatchSaveUserMenuPermissionsDto } from './dto/save-user-menu-permission.dto';

/**
 * 用户菜单权限 Controller（user-level menu permission controller）。
 *
 * 路由前缀：users（与 UsersController 一致），实际路径示例：
 *   GET  /mdm/users/:membershipId/menu-permissions   —— 查询用户菜单权限
 *   POST /mdm/users/:membershipId/menu-permissions   —— 批量保存用户菜单权限
 *
 * 系统权限配置目录（system-configs catalog）由独立 Controller 暴露在 /mdm/system-configs。
 */
@ApiTags('User Menu Permissions')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('users')
export class UserMenuPermissionsController {
  constructor(private service: UserMenuPermissionsService) {}

  /**
   * GET /users/:membershipId/menu-permissions
   * 返回某成员身份（membership）下的全部菜单权限配置。
   */
  @Get(':membershipId/menu-permissions')
  @ApiOperation({
    summary: '查询用户菜单权限',
    description: '获取指定成员身份（membershipId）的全部菜单权限授予信息',
  })
  @ApiParam({ name: 'membershipId', description: '成员身份 ID（IamTenantMembership.id）' })
  @ApiResponse({ status: 200, description: '成功返回用户菜单权限列表' })
  @Permissions('iam:users:read', 'iam:memberships:manage-permissions')
  findByMembership(
    @Param('membershipId') membershipId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.findByMembership(membershipId, user);
  }

  /**
   * POST /users/:membershipId/menu-permissions
   * 批量替换某成员身份的菜单权限。
   */
  @HttpCode(201)
  @Post(':membershipId/menu-permissions')
  @ApiOperation({
    summary: '批量保存用户菜单权限',
    description: '批量替换指定成员身份（membershipId）的所有菜单权限配置',
  })
  @ApiParam({ name: 'membershipId', description: '成员身份 ID（IamTenantMembership.id）' })
  @ApiResponse({ status: 201, description: '用户菜单权限保存成功' })
  @Permissions('iam:users:update', 'iam:memberships:manage-permissions')
  batchSave(
    @Param('membershipId') membershipId: string,
    @Body() dto: BatchSaveUserMenuPermissionsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.batchSave(membershipId, dto.tenantId, dto.permissions, user);
  }
}

/**
 * 系统权限配置目录 Controller（system permission configs catalog）。
 *
 * 独立 Controller，路径：GET /mdm/system-configs。返回所有已注册的系统权限
 * 配置项（菜单 / 操作 / 过滤器 / 列），供前端权限编辑器使用。
 */
@ApiTags('System Permission Configs')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('system-configs')
export class SystemConfigsController {
  constructor(private service: UserMenuPermissionsService) {}

  /**
   * GET /system-configs
   * 返回系统权限配置目录。
   */
  @Get()
  @ApiOperation({
    summary: '获取系统权限配置目录',
    description: '返回所有已注册的系统权限配置项（系统/菜单/操作/过滤器/列）',
  })
  @ApiResponse({ status: 200, description: '成功返回系统权限配置列表' })
  @Permissions('iam:users:read')
  getSystemConfigs() {
    return this.service.getSystemConfigs();
  }
}
