import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SkipTenantGuard, Permissions } from '@pane/server-core';
import { CharBindingsService } from './char-bindings.service';
import {
  CharBindingCreateInput,
  CharBindingUpdateInput,
  BatchMultiCharBindingInput,
  ImportFromCategoryInput,
} from './dto/char-binding.dto';

/**
 * 特征绑定控制器 — 跨域通用 REST 路由
 *
 * 路由结构：
 *   GET    /api/char-bindings                     → 查询绑定列表
 *   GET    /api/char-bindings/by-characteristic    → 反查特征的绑定目标
 *   POST   /api/char-bindings                     → 创建绑定
 *   POST   /api/char-bindings/batch-multi          → 批量多对多绑定
 *   POST   /api/char-bindings/import-from-category → 从分类导入绑定
 *   PATCH  /api/char-bindings/:id                 → 更新绑定
 *   DELETE /api/char-bindings/:id                 → 软删除绑定
 */
@ApiTags('特征绑定')
@SkipTenantGuard()
@Controller('api/char-bindings')
export class CharBindingsController {
  constructor(private readonly service: CharBindingsService) {}

  @Get()
  @ApiOperation({ summary: '查询特征绑定列表', description: '根据实例 ID、目标类型、目标 ID 等条件查询特征绑定列表' })
  @ApiResponse({ status: 200, description: '成功返回特征绑定列表' })
  @Permissions('mdm:char-binding:read')
  async list(
    @Query('instanceId') instanceId?: string,
    @Query('targetType') targetType?: string,
    @Query('targetId') targetId?: string,
    @Query('pageSize') pageSize?: string,
  ): Promise<{ data: unknown[] }> {
    return this.service.list({
      instanceId,
      targetType,
      targetId,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });
  }

  @Get('by-characteristic')
  @ApiOperation({ summary: '反查特征绑定目标', description: '根据特征 ID 反查该特征绑定到的所有目标实体' })
  @ApiResponse({ status: 200, description: '成功返回特征绑定的目标列表' })
  @Permissions('mdm:char-binding:read')
  async byCharacteristic(@Query('characteristicId') characteristicId: string): Promise<{ data: unknown[] }> {
    return this.service.byCharacteristic(characteristicId);
  }

  @HttpCode(201)
  @Post()
  @ApiOperation({ summary: '创建特征绑定', description: '创建一条新的特征绑定关系' })
  @ApiResponse({ status: 201, description: '特征绑定创建成功' })
  @Permissions('mdm:char-binding:create')
  async create(@Body() dto: CharBindingCreateInput): Promise<{ data: unknown }> {
    const entity = await this.service.create(dto);
    return { data: entity };
  }

  @Post('batch-multi')
  @ApiOperation({ summary: '批量多对多绑定', description: '批量创建多个特征与多个目标之间的绑定关系' })
  @ApiResponse({ status: 200, description: '批量绑定成功' })
  @HttpCode(HttpStatus.OK)
  @Permissions('mdm:char-binding:create')
  async batchMulti(@Body() dto: BatchMultiCharBindingInput) {
    return this.service.batchMulti(dto);
  }

  @Post('import-from-category')
  @ApiOperation({ summary: '从分类导入绑定', description: '从指定分类中导入特征绑定关系到目标实体' })
  @ApiResponse({ status: 200, description: '从分类导入绑定成功' })
  @HttpCode(HttpStatus.OK)
  @Permissions('mdm:char-binding:create')
  async importFromCategory(@Body() dto: ImportFromCategoryInput) {
    return this.service.importFromCategory(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新特征绑定', description: '根据 ID 更新特征绑定的属性' })
  @ApiResponse({ status: 200, description: '特征绑定更新成功' })
  @ApiParam({ name: 'id', description: '特征绑定 ID' })
  @Permissions('mdm:char-binding:update')
  async update(@Param('id') id: string, @Body() dto: CharBindingUpdateInput): Promise<{ data: unknown }> {
    const entity = await this.service.update(id, dto);
    return { data: entity };
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除特征绑定', description: '根据 ID 软删除特征绑定关系' })
  @ApiResponse({ status: 204, description: '特征绑定删除成功' })
  @ApiParam({ name: 'id', description: '特征绑定 ID' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('mdm:char-binding:delete')
  async remove(@Param('id') id: string) {
    await this.service.remove(id);
  }
}
