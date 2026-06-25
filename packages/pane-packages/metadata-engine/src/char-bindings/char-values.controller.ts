import {
  Controller,
  Get,
  Put,
  Delete,
  Query,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipTenantGuard, Permissions } from '@pane/server-core';
import { CharValuesService } from './char-values.service';
import { CharacteristicResolutionService } from './characteristic-resolution.service';
import { type BatchSetCharValuesInput, type ClearCharValueInput } from './dto/char-value.dto';

/**
 * 特征值控制器 — 实例级特征值读写
 *
 * 路由结构：
 *   GET    /api/char-values  → 解析后的 schema + values
 *   PUT    /api/char-values  → 批量设置特征值
 *   DELETE /api/char-values  → 清除特征值
 */
@ApiTags('特征值')
@SkipTenantGuard()
@Controller('api/char-values')
export class CharValuesController {
  constructor(
    private readonly valuesService: CharValuesService,
    private readonly resolutionService: CharacteristicResolutionService,
  ) {}

  /**
   * 获取实体的完整 schema + values 视图。
   * 返回该实体从分类继承的所有特征定义及当前值。
   */
  @Get()
  @ApiOperation({ summary: '获取实体特征值', description: '获取指定实体的完整特征 schema 及当前值，包含从分类继承的所有特征定义' })
  @ApiResponse({ status: 200, description: '成功返回实体的特征 schema 与值' })
  @Permissions('mdm:char-value:read')
  async resolve(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ) {
    const data = await this.resolutionService.resolveWithValues(entityType, entityId);
    return { data };
  }

  /**
   * 批量设置特征值（PUT 语义，幂等）。
   */
  @Put()
  @ApiOperation({ summary: '批量设置特征值', description: '以幂等方式批量设置指定实体的特征值' })
  @ApiResponse({ status: 200, description: '特征值设置成功' })
  @HttpCode(HttpStatus.OK)
  @Permissions('mdm:char-value:write')
  async batchSet(@Body() dto: BatchSetCharValuesInput) {
    const result = await this.valuesService.batchSetValues(
      dto.entityType,
      dto.entityId,
      dto.values,
    );
    return result;
  }

  /**
   * 清除特征值（软删除）。
   */
  @Delete()
  @ApiOperation({ summary: '清除特征值', description: '软删除指定实体的特征值' })
  @ApiResponse({ status: 204, description: '特征值清除成功' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('mdm:char-value:write')
  async clear(@Body() dto: ClearCharValueInput) {
    await this.valuesService.clearValue(
      dto.entityType,
      dto.entityId,
      dto.characteristicId,
    );
  }
}
