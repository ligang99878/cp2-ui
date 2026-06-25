import { HttpStatus, HttpCode, Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { SendCreationCodeDto } from './dto/send-creation-code.dto';
import { BatchDeleteDto, Permissions, Public, SkipTenantGuard } from '@pane/server-core';
import { ApplyColumnFilter } from '@pane/permission-engine';
import { PERMISSIONS } from '../../shared';
import { InternalAuthGuard } from '../auth/internal-auth.guard';

@ApiTags('Users')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: '查询用户列表', description: '分页查询所有用户信息，支持条件筛选' })
  @ApiResponse({ status: 200, description: '成功返回用户列表' })
  @Permissions(PERMISSIONS.USER_READ)
  @ApplyColumnFilter('iam', 'users')
  findAll(@Query() query: UserQueryDto) {
    // IAM 用户管理是平台级功能，管理员需看到所有用户，不应用行级数据过滤
    return this.usersService.findAll(query);
  }

  @HttpCode(201)
  @Post('send-code')
  @ApiOperation({ summary: '发送用户创建验证码', description: '向指定手机号发送用于创建用户的验证码' })
  @ApiResponse({ status: 201, description: '验证码发送成功' })
  @Permissions(PERMISSIONS.USER_CREATE)
  sendCreationCode(@Body() dto: SendCreationCodeDto) {
    return this.usersService.sendCreationCode(dto.phone);
  }

  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建用户', description: '创建新的平台用户' })
  @ApiResponse({ status: 201, description: '用户创建成功' })
  @Permissions(PERMISSIONS.USER_CREATE)
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @HttpCode(201)
  @Post('batch-delete')
  @ApiOperation({ summary: '批量删除用户', description: '根据用户ID列表批量删除用户' })
  @ApiResponse({ status: 201, description: '批量删除成功' })
  @Permissions(PERMISSIONS.USER_DELETE)
  removeBatch(@Body() dto: BatchDeleteDto) {
    return this.usersService.removeBatch(dto.ids);
  }

  /**
   * Internal endpoint for sub-system PermissionsGuards.
   * Returns all API permission strings for a user.
   * // TODO: In monolith, internal service auth may be simplified
   */
  @Public()
  @UseGuards(InternalAuthGuard)
  @Get(':id/permissions')
  @ApiOperation({ summary: '获取用户权限列表', description: '获取指定用户的所有 API 权限字符串，供子系统权限守卫内部调用' })
  @ApiParam({ name: 'id', description: '用户ID' })
  @ApiResponse({ status: 200, description: '成功返回用户权限列表' })
  async getUserPermissions(@Param('id') id: string) {
    const permissions = await this.usersService.getUserPermissions(id);
    return { data: permissions };
  }

  @Get(':id')
  @ApiOperation({ summary: '查询单个用户', description: '根据用户ID查询用户详细信息' })
  @ApiParam({ name: 'id', description: '用户ID' })
  @ApiResponse({ status: 200, description: '成功返回用户详情' })
  @Permissions(PERMISSIONS.USER_READ)
  @ApplyColumnFilter('iam', 'users')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新用户', description: '根据用户ID更新用户信息' })
  @ApiParam({ name: 'id', description: '用户ID' })
  @ApiResponse({ status: 200, description: '用户更新成功' })
  @Permissions(PERMISSIONS.USER_UPDATE)
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  @ApiOperation({ summary: '删除用户', description: '根据用户ID删除指定用户' })
  @ApiParam({ name: 'id', description: '用户ID' })
  @ApiResponse({ status: 204, description: '用户删除成功' })
  @Permissions(PERMISSIONS.USER_DELETE)
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
