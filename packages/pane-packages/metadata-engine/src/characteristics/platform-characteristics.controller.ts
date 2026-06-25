/**
 * PlatformCharacteristicsController — 平台侧特征管理 HTTP 入口
 *
 * 路由前缀：api/platform-characteristics（扁平化路由，避免超过 3 层嵌套）
 * 跳过租户守卫：所有操作在 PLATFORM_TENANT_ID 上下文执行
 * 权限：mdm:characteristic:create
 */

import {
  Controller, Post,
  Body, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipTenantGuard, Permissions, CurrentUser } from '@pane/server-core';
import type { RequestUser } from '@pane/server-core';
import { CharacteristicsService } from './characteristics.service';
import { PlatformSimpleCharacteristicDto } from './dto/characteristic.dto';
import type { ItemResponse } from '@pane/server-core';

@ApiTags('平台特征管理')
@SkipTenantGuard()
@Controller('api/platform-characteristics')
export class PlatformCharacteristicsController {
  constructor(private readonly service: CharacteristicsService) {}

  @HttpCode(201)
  @Post('simple')
  @ApiOperation({
    summary: '极简创建特征',
    description: '平台运营人员仅提供 name + options，后端自动推导 dataType / code 并创建特征及选项',
  })
  @ApiResponse({ status: 201, description: '特征创建成功' })
  @Permissions('mdm:characteristic:create')
  async simpleCreate(
    @Body() dto: PlatformSimpleCharacteristicDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.simpleCreate(dto, user);
    return { data: entity };
  }
}
