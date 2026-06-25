import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SkipTenantGuard, Permissions, CurrentUser } from '@pane/server-core';
import type { RequestUser } from '@pane/server-core';
import { CharacteristicsService } from './characteristics.service';
import { type CharacteristicCreateInput, type CharacteristicUpdateInput } from './dto/characteristic.dto';
import {
  type DomainQueryInput,
  type ArchiveInput,
  type BatchDeleteInput,
  type ItemResponse,
  type ListResponse,
  type BatchResponse,
} from '@pane/server-core';

@ApiTags('特征管理')
@SkipTenantGuard()
@Controller('api/characteristics')
export class CharacteristicsController {
  constructor(private readonly service: CharacteristicsService) {}

  @Get()
  @ApiOperation({ summary: '查询特征列表', description: '根据查询条件分页获取特征定义列表' })
  @ApiResponse({ status: 200, description: '成功返回特征列表' })
  @Permissions('mdm:characteristic:read')
  async list(
    @Query() query: DomainQueryInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ListResponse<Record<string, unknown>>> {
    return this.service.findAll(query, user);
  }

  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建特征', description: '创建一条新的特征定义记录（仅平台用户）' })
  @ApiResponse({ status: 201, description: '特征创建成功' })
  @Permissions('mdm:characteristic:create')
  async create(
    @Body() dto: CharacteristicCreateInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.create(dto, user);
    return { data: entity };
  }

  @Post('batch-delete')
  @ApiOperation({ summary: '批量删除特征', description: '根据 ID 列表批量删除特征定义（仅平台用户）' })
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
  @ApiOperation({ summary: '查询单个特征', description: '根据 ID 获取特征定义详情' })
  @ApiResponse({ status: 200, description: '成功返回特征详情' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:read')
  async findById(@Param('id') id: string): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.findById(id);
    return { data: entity };
  }

  @Get(':id/detail')
  @ApiOperation({ summary: '查询特征完整详情', description: '根据 ID 获取特征定义的完整详情（含关联数据）' })
  @ApiResponse({ status: 200, description: '成功返回特征完整详情' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:read')
  async detail(@Param('id') id: string): Promise<unknown> {
    return this.service.getDetail(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新特征', description: '根据 ID 更新特征定义的属性（仅平台用户）' })
  @ApiResponse({ status: 200, description: '特征更新成功' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:update')
  async update(
    @Param('id') id: string,
    @Body() dto: CharacteristicUpdateInput,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.update(id, dto, user);
    return { data: entity };
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除特征', description: '根据 ID 删除单个特征定义（仅平台用户）' })
  @ApiResponse({ status: 204, description: '特征删除成功' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('mdm:characteristic:delete')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<void> {
    await this.service.delete(id, user);
  }

  // ─── 生命周期 ─────────────────────────────────────────────────


  @HttpCode(201)
  @Post(':id/publish')
  @ApiOperation({ summary: '发布特征', description: '将草稿状态的特征发布为正式版本（仅平台用户）' })
  @ApiResponse({ status: 201, description: '特征发布成功' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:publish')
  async publish(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.publish(id, user);
    return { data: entity };
  }

  @HttpCode(201)
  @Post(':id/archive')
  @ApiOperation({ summary: '归档特征', description: '将特征归档，可附带归档原因（仅平台用户）' })
  @ApiResponse({ status: 201, description: '特征归档成功' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:update')
  async archive(
    @Param('id') id: string,
    @Body() dto: ArchiveInput | undefined,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.archive(id, dto?.reason, user);
    return { data: entity };
  }


  @HttpCode(201)
  @Post(':id/revert-to-draft')
  @ApiOperation({ summary: '回退为草稿', description: '将已发布或已归档的特征回退为草稿状态（仅平台用户）' })
  @ApiResponse({ status: 201, description: '回退为草稿成功' })
  @ApiParam({ name: 'id', description: '特征 ID' })
  @Permissions('mdm:characteristic:update')
  async revertToDraft(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ItemResponse<Record<string, unknown>>> {
    const entity = await this.service.revertToDraft(id, user);
    return { data: entity };
  }
}
