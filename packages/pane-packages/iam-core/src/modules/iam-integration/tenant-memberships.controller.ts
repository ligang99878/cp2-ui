import { Controller, Get, Post, Body, Query, ForbiddenException, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@pane/server-core';
import { IamIntegrationService } from './iam-integration.service';
import { CreateTenantMemberDto } from './dto/create-tenant-member.dto';

/**
 * Tenant Memberships Controller —— 租户成员列表查询
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   GET /mdm/tenant-memberships?tenantCode=xxx
 *
 * 用途：
 *   1. 租户成员管理页面（TenantMembersPage）—— 显示当前租户全部成员
 *   2. 审批人选择器（OA Forms）—— 选择审批节点处理人
 *
 * 权限：仅需登录认证（JWT），不需要单独 @Permissions 声明（MDM 阶段权限透传）。
 *
 * 注：tenantCode 参数仅供前端语义提示，权威 tenantId 始终从 JWT 上下文（CurrentUser）
 * 解析，避免越权查询其他租户成员。
 */
@ApiTags('Tenant Memberships')
@ApiBearerAuth()
@Controller('tenant-memberships')
export class TenantMembershipsController {
  constructor(private readonly iamIntegration: IamIntegrationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '新建租户成员（同时创建用户账号并关联当前租户）' })
  @ApiCreatedResponse({ description: '成员创建成功，返回新创建的成员信息' })
  async create(
    @CurrentUser() user: { id: string; tenantId?: string },
    @Body() dto: CreateTenantMemberDto,
  ): Promise<{
    id: string;
    userId: string;
    username: string;
    realName: string | null;
    phone: string | null;
    joinedAt: string;
  }> {
    if (!user?.tenantId) {
      throw new ForbiddenException('Tenant context not resolved');
    }
    return this.iamIntegration.createMember(user.tenantId, dto);
  }

  @Get()
  @ApiOperation({ summary: '查询当前租户成员列表（含审批人选择器）' })
  list(
    @CurrentUser() user: { id: string; tenantId?: string },
    @Query('tenantCode') _tenantCode?: string,
  ): Promise<{
    items: Array<{
      id: string;
      userId: string;
      username: string;
      realName: string | null;
      phone: string | null;
      roles: { id: string; name: string }[];
      joinedAt: string;
    }>;
    total: number;
  }> {
    if (!user?.tenantId) {
      throw new ForbiddenException('Tenant context not resolved');
    }
    void _tenantCode;
    return this.iamIntegration.listTenantMembers(user.tenantId);
  }
}
