import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { SkipTenantGuard } from '@pane/server-core';
import { Prisma } from '@prisma/client';

/** 实体字段元数据描述 */
export interface EntityFieldMeta {
  /** 字段名 */
  name: string;
  /** 字段类型（String | Int | Boolean | DateTime | Float | Decimal | Json 等） */
  type: string;
  /** 是否可空 */
  isNullable: boolean;
  /** 是否主键 */
  isId: boolean;
  /** 是否关联字段（relation） */
  isRelation: boolean;
  /** 是否有默认值 */
  hasDefault: boolean;
  /** 数据库列名（来自 @map） */
  dbName: string | null;
  /** 字段注释（来自 Prisma schema 的 /// 注释） */
  documentation: string | null;
}

/**
 * 平台声明式元数据控制器 — 从 Prisma schema 动态读取实体字段定义
 *
 * 路由结构：
 *   GET /api/platform/entity-fields?entityType=SalesOrderItem → 获取实体字段元数据
 */
@ApiTags('平台声明式元数据')
@SkipTenantGuard()
@Controller('api/platform/entity-fields')
export class PlatformEntityFieldsController {
  /**
   * 支持的实体类型白名单（防止任意模型被查询）。
   * 新增实体类型时需同步更新此白名单。
   */
  private static readonly ALLOWED_ENTITIES = new Set([
    'SalesOrder',
    'SalesOrderItem',
    'Item',
    'Operation',
    'WorkCenter',
    'Equipment',
    'ItemCategory',
    'OperationType',
    'WorkCenterType',
    'EquipmentType',
    'BomTemplate',
  ]);

  @Get()
  @ApiOperation({
    summary: '获取实体字段元数据',
    description: '从 Prisma schema 动态读取指定业务实体的字段定义，支持声明式 UI 渲染。',
  })
  @ApiQuery({ name: 'entityType', required: true, description: '实体类型名（如 SalesOrderItem）' })
  @ApiResponse({ status: 200, description: '成功返回字段元数据列表' })
  list(@Query('entityType') entityType: string): { data: EntityFieldMeta[] } {
    if (!entityType || !PlatformEntityFieldsController.ALLOWED_ENTITIES.has(entityType)) {
      return { data: [] };
    }

    const model = Prisma.dmmf.datamodel.models.find((m) => m.name === entityType);
    if (!model) return { data: [] };

    const data: EntityFieldMeta[] = model.fields.map((field) => ({
      name: field.name,
      type: field.type,
      isNullable: !field.isRequired,
      isId: field.isId,
      isRelation: field.kind === 'object' || field.kind === 'unsupported',
      hasDefault: field.hasDefaultValue,
      dbName: field.dbName ?? null,
      documentation: field.documentation ?? null,
    }));

    return { data };
  }
}
