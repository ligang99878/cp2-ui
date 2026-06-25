import { Controller, Get, Post, Patch, Body, Param, Query, HttpStatus, HttpCode } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Permissions, SkipTenantGuard } from '@pane/server-core';
import { SuperAdminsService } from './super-admins.service';
import { CreateSuperAdminDto } from './dto/create-super-admin.dto';
import { UpdateSuperAdminDto } from './dto/update-super-admin.dto';
import { CreateMemberDto } from './dto/create-member.dto';
import { SUPER_ADMIN_PERMISSIONS } from '../../shared';

@ApiTags('SuperAdmins')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('users/super-admins')
export class SuperAdminsController {
  constructor(private superAdminsService: SuperAdminsService) {}

  @Get()
  @ApiOperation({ summary: '查询超级管理员列表', description: '分页查询超级管理员，支持按作用域筛选' })
  @ApiQuery({ name: 'page', required: false, description: '页码，默认 1' })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页条数，默认 20' })
  @ApiQuery({ name: 'scope', required: false, description: '作用域筛选' })
  @ApiResponse({ status: 200, description: '成功返回超级管理员分页列表' })
  @Permissions(SUPER_ADMIN_PERMISSIONS.MANAGE)
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('scope') scope?: string,
  ) {
    return this.superAdminsService.findAll({
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      scope,
    });
  }

  @Post()
  @ApiOperation({ summary: '创建超级管理员', description: '创建新的超级管理员账户' })
  @ApiResponse({ status: 201, description: '超级管理员创建成功' })
  @HttpCode(HttpStatus.CREATED)
  @Permissions(SUPER_ADMIN_PERMISSIONS.MANAGE)
  create(@Body() dto: CreateSuperAdminDto) {
    return this.superAdminsService.create(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: '查询单个超级管理员', description: '根据ID查询超级管理员详细信息' })
  @ApiParam({ name: 'id', description: '超级管理员ID' })
  @ApiResponse({ status: 200, description: '成功返回超级管理员详情' })
  @Permissions(SUPER_ADMIN_PERMISSIONS.MANAGE)
  findOne(@Param('id') id: string) {
    return this.superAdminsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新超级管理员', description: '根据ID更新超级管理员信息' })
  @ApiParam({ name: 'id', description: '超级管理员ID' })
  @ApiResponse({ status: 200, description: '超级管理员更新成功' })
  @Permissions(SUPER_ADMIN_PERMISSIONS.MANAGE)
  update(@Param('id') id: string, @Body() dto: UpdateSuperAdminDto) {
    return this.superAdminsService.update(id, dto);
  }

  @Patch(':id/disable')
  @ApiOperation({ summary: '禁用超级管理员', description: '根据ID禁用指定的超级管理员账户' })
  @ApiParam({ name: 'id', description: '超级管理员ID' })
  @ApiResponse({ status: 200, description: '超级管理员禁用成功' })
  @Permissions(SUPER_ADMIN_PERMISSIONS.MANAGE)
  disable(@Param('id') id: string, @Body() _body: Record<string, unknown>) {
    return this.superAdminsService.disable(id);
  }

  @Get(':id/members')
  @ApiOperation({ summary: '查询超级管理员的成员列表', description: '获取指定超级管理员下属的所有成员' })
  @ApiParam({ name: 'id', description: '超级管理员ID' })
  @ApiResponse({ status: 200, description: '成功返回成员列表' })
  @Permissions(SUPER_ADMIN_PERMISSIONS.MEMBER_MANAGE)
  findMembers(@Param('id') id: string) {
    return this.superAdminsService.findMembers(id);
  }

  @Post(':id/members')
  @ApiOperation({ summary: '添加成员', description: '为指定超级管理员添加新成员' })
  @ApiParam({ name: 'id', description: '超级管理员ID' })
  @ApiResponse({ status: 201, description: '成员添加成功' })
  @HttpCode(HttpStatus.CREATED)
  @Permissions(SUPER_ADMIN_PERMISSIONS.MEMBER_MANAGE)
  createMember(@Param('id') id: string, @Body() dto: CreateMemberDto) {
    return this.superAdminsService.createMember(id, dto);
  }
}
