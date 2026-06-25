import {
  Controller,
  Get,
  Put,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Permissions, SkipTenantGuard } from '@pane/server-core';
import { TenantSettingsService } from './tenant-settings.service';
import { PERMISSIONS } from '../../shared/constants';

@ApiTags('租户设置')
@ApiBearerAuth()
@SkipTenantGuard()
@Controller('tenant-settings')
export class TenantSettingsController {
  constructor(private readonly service: TenantSettingsService) {}

  @Get()
  @ApiOperation({ summary: '查询租户设置列表（按 category 过滤）' })
  @Permissions(PERMISSIONS.TENANT_SETTING_READ)
  findAll(
    @Query('tenantCode') tenantCode: string,
    @Query('category') category?: string,
  ): Promise<unknown> {
    return this.service.findAll({ tenantCode, category });
  }

  @Get(':id')
  @ApiOperation({ summary: '查询单个设置项' })
  @Permissions(PERMISSIONS.TENANT_SETTING_READ)
  findOne(@Param('id') id: string): Promise<unknown> {
    return this.service.findOne(id);
  }

  @Put('batch')
  @ApiOperation({ summary: '批量创建/更新设置项' })
  @Permissions(PERMISSIONS.TENANT_SETTING_UPDATE)
  batchUpsert(@Body() body: { items: Array<{ tenantCode: string; category: string; key: string; value: unknown; description?: string }> }): Promise<unknown> {
    return this.service.batchUpsert(body.items);
  }

   
  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: '删除设置项' })
  @Permissions(PERMISSIONS.TENANT_SETTING_UPDATE)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
