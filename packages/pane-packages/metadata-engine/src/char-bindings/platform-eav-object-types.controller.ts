import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipTenantGuard } from '@pane/server-core';
import {
  EAV_OBJECT_TYPE_ITEMS,
  type EavObjectTypeItem,
} from '@pane/shared';

/** 平台 EAV 对象类型描述（向后兼容导出） */
export type PlatformEavObjectTypeItem = EavObjectTypeItem;

/** 分类策略（向后兼容导出） */
export type CategoryStrategy = EavObjectTypeItem['categoryStrategy'];

/**
 * 平台 EAV 对象类型控制器 — 返回系统支持的全部 EAV 对象类型列表
 *
 * 路由结构：
 *   GET /api/platform/eav-object-types → 获取对象类型列表
 */
@ApiTags('平台 EAV 对象类型')
@SkipTenantGuard()
@Controller('api/platform/eav-object-types')
export class PlatformEavObjectTypesController {
  @Get()
  @ApiOperation({
    summary: '获取平台 EAV 对象类型列表',
    description: '返回系统支持的全部 EAV 对象类型及其分类策略（HIERARCHICAL / FLAT）',
  })
  @ApiResponse({ status: 200, description: '成功返回对象类型列表' })
  list(): { data: PlatformEavObjectTypeItem[] } {
    return { data: EAV_OBJECT_TYPE_ITEMS };
  }
}
