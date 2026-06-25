import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SkipTenantGuard, Permissions, CurrentUser } from '@pane/server-core';
import type { RequestUser } from '@pane/server-core';
import { CharacteristicOptionsService } from './characteristic-options.service';
import { type CharacteristicOptionCreateInput, type CharacteristicOptionUpdateInput } from './dto/characteristic-option.dto';
import {
  type DomainQueryInput,
  type BatchDeleteInput,
  type ItemResponse,
  type ListResponse,
  type BatchResponse,
} from '@pane/server-core';

/**
 * 特征选项控制器
 *
 * 写操作仅平台用户可调用，租户用户会在 service 层被拒绝。
 */
@ApiTags('特征选项')
@SkipTenantGuard()
@Controller('api/characteristic-options')
export class CharacteristicOptionsController {
  constructor(private readonly service: CharacteristicOptionsService) {}

  @Get()
  @ApiOperation({ summary: '查询特征选项列表', description: '根据查询条件分页获取特征选项列表' })
  @ApiResponse({ status: 200, description: '成功返回特征选项列表' })
  @Permissions('mdm:characteristic:read')
  async list(
    @Query() query: DomainQueryInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ListResponse<Record<string, unknown>>> {
    return this.service.findAll(query, user);
  }

  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建特征选项', description: '创建一条新的特征选项记录（仅平台用户）' })
  @ApiResponse({ status: 201, description: '特征选项创建成功' })
  @Permissions('mdm:characteristic:create')
  async create(
    @Body() dto: CharacteristicOptionCreateInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.create(dto, user);
    return { data: entity };
  }

  @Post('batch-delete')
  @ApiOperation({ summary: '批量删除特征选项', description: '根据 ID 列表批量删除特征选项（仅平台用户）' })
  @ApiResponse({ status: 200, description: '批量删除成功' })

  @HttpCode(HttpStatus.OK)
  @Permissions('mdm:characteristic:delete')
  async batchDelete(
    @Body() dto: BatchDeleteInput,
    @CurrentUser() user: RequestUser,
  ): Promise<BatchResponse> {
    const result = await this.service.batchDelete(dto.ids, user);
    return { data: result };
  }

  @Get(':id')
  @ApiOperation({ summary: '查询单个特征选项', description: '根据 ID 获取特征选项详情' })
  @ApiResponse({ status: 200, description: '成功返回特征选项详情' })
  @ApiParam({ name: 'id', description: '特征选项 ID' })
  @Permissions('mdm:characteristic:read')
  async findById(@Param('id') id: string): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.findById(id);
    return { data: entity };
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新特征选项', description: '根据 ID 更新特征选项的属性（仅平台用户）' })
  @ApiResponse({ status: 200, description: '特征选项更新成功' })
  @ApiParam({ name: 'id', description: '特征选项 ID' })
  @Permissions('mdm:characteristic:update')
  async update(
    @Param('id') id: string,
    @Body() dto: CharacteristicOptionUpdateInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.update(id, dto, user);
    return { data: entity };
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除特征选项', description: '根据 ID 删除单个特征选项（仅平台用户）' })
  @ApiResponse({ status: 204, description: '特征选项删除成功' })
  @ApiParam({ name: 'id', description: '特征选项 ID' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('mdm:characteristic:delete')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<void> {
    await this.service.delete(id, user);
  }
}
