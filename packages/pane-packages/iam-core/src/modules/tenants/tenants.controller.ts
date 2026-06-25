import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  Inject,
  NotFoundException,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Permissions, Public } from '@pane/server-core';
import { SMS_PROVIDER, SmsProvider } from '../../contracts';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';

@ApiTags('租户管理')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(
    private readonly service: TenantsService,
    @Inject(SMS_PROVIDER) private readonly smsService: SmsProvider,
  ) {}

  /** 查询租户列表（分页 + 状态筛选 + 搜索） */
  @Get()
  @ApiOperation({ summary: '查询租户列表' })
  @Permissions('mdm:tenant:read')
  findAll(
    @Query('page') page?: number,
    @Query('pageSize') pageSize?: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAll({ page, pageSize, status, search });
  }

  /** 根据租户编码查询租户（供前端子域名/租户编码解析使用，可公开访问） */
  @Get('by-code/:code')
  @Public()
  @ApiOperation({ summary: '根据编码查询租户' })
  async findByCode(@Param('code') code: string) {
    const tenant = await this.service.findByCode(code);
    if (!tenant) throw new NotFoundException(`租户编码 ${code} 不存在`);
    return { id: tenant.id, code: tenant.code, name: tenant.name, status: tenant.status };
  }

  /** 查询单个租户详情 */
  @Get(':id')
  @ApiOperation({ summary: '查询租户详情' })
  @Permissions('mdm:tenant:read')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  /** 统一创建租户（User-First 模型，含验证码校验） */
  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建租户' })
  @Public()
  create(@Body() dto: CreateTenantDto) {
    return this.service.create(dto);
  }

  /** 发送注册短信验证码（无需登录） */
  @HttpCode(201)
  @Post('register/send-code')
  @Public()
  @ApiOperation({ summary: '发送注册短信验证码' })
  sendCode(@Body() body: { phone: string }) {
    return this.smsService.sendCode(body.phone);
  }

  /** 自助注册（无需登录，复用统一创建流程） */
  @HttpCode(201)
  @Post('register')
  @Public()
  @ApiOperation({ summary: '租户自助注册' })
  register(@Body() dto: CreateTenantDto) {
    return this.service.create(dto);
  }

  /** 更新租户基本信息 */
  @Put(':id')
  @ApiOperation({ summary: '更新租户信息' })
  @Permissions('mdm:tenant:update')
  update(
    @Param('id') id: string,
    @Body() body: {
      name?: string;
      contactName?: string;
      contactPhone?: string;
      contactEmail?: string;
    },
  ) {
    return this.service.update(id, body);
  }

  /** 审批通过 —— PENDING_APPROVAL → ACTIVE */
   
  @HttpCode(201)
  @Post(':id/approve')
  @ApiOperation({ summary: '审批通过' })
  @Permissions('mdm:tenant:update')
  approve(@Param('id') id: string) {
    return this.service.approve(id);
  }

  /** 重置租户管理员密码 */
  @HttpCode(201)
  @Post(':id/reset-password')
  @ApiOperation({ summary: '重置租户管理员密码' })
  @Permissions('mdm:tenant:update')
  resetPassword(
    @Param('id') id: string,
    @Body() body: { newPassword: string },
  ) {
    return this.service.resetPassword(id, body.newPassword);
  }

  /** 驳回 —— PENDING_APPROVAL → REJECTED */
  @HttpCode(201)
  @Post(':id/reject')
  @ApiOperation({ summary: '驳回注册' })
  @Permissions('mdm:tenant:update')
  reject(
    @Param('id') id: string,
    @Body() body: { rejectReason: string },
  ) {
    return this.service.reject(id, body);
  }

  /** 停用 —— ACTIVE → SUSPENDED */
   
  @HttpCode(201)
  @Post(':id/suspend')
  @ApiOperation({ summary: '停用租户' })
  @Permissions('mdm:tenant:update')
  suspend(@Param('id') id: string) {
    return this.service.suspend(id);
  }
}
