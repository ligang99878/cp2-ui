/**
 * EAV（实体-属性-值）平台常量 —— 前后端单一来源
 *
 * 任何需要引用 targetType / entityTypeCode 的地方都应从本文件引入，
 * 禁止在业务代码中重复硬编码以下字符串。
 */

/** EAV 支持的目标类型（与 Prisma targetType 对齐） */
export const EAV_TARGET_TYPES = [
  'ITEM_CATEGORY',
  'OPERATION_TYPE',
  'WORK_CENTER_TYPE',
  'EQUIPMENT_TYPE',
  'SALES_ORDER',
  'SALES_ORDER_ITEM',
  'OPERATION',
  'BOM_TEMPLATE',
] as const;

/** EAV targetType 类型 */
export type EavTargetType = (typeof EAV_TARGET_TYPES)[number];

/** 用于 Set / Map 快速判断 */
export const EAV_TARGET_TYPE_SET = new Set<string>(EAV_TARGET_TYPES);

/** 前端 entityTypeCode → EAV targetType 映射 */
export const EAV_ENTITY_TYPE_CODE_MAP = {
  ItemCategory: 'ITEM_CATEGORY',
  OperationType: 'OPERATION_TYPE',
  WorkCenterType: 'WORK_CENTER_TYPE',
  EquipmentType: 'EQUIPMENT_TYPE',
  SalesOrder: 'SALES_ORDER',
  SalesOrderItem: 'SALES_ORDER_ITEM',
  Operation: 'OPERATION',
  BomTemplate: 'BOM_TEMPLATE',
} as const satisfies Record<string, EavTargetType>;

/** 前端 entityTypeCode 类型 */
export type EavEntityTypeCode = keyof typeof EAV_ENTITY_TYPE_CODE_MAP;

/** 平台 EAV 对象类型分类策略 */
export type EavCategoryStrategy = 'HIERARCHICAL' | 'FLAT';

/** 平台 EAV 对象类型完整描述 —— 供 API 与前端下拉选择使用 */
export interface EavObjectTypeItem {
  /** 对象类型编码（前端 entityTypeCode） */
  code: EavEntityTypeCode;
  /** 对应 Prisma targetType */
  targetType: EavTargetType;
  /** 对象类型中文名称 */
  label: string;
  /** 分类策略：HIERARCHICAL（树形层级） | FLAT（扁平列表） */
  categoryStrategy: EavCategoryStrategy;
}

/** 平台 EAV 对象类型常量列表 */
export const EAV_OBJECT_TYPE_ITEMS: EavObjectTypeItem[] = [
  {
    code: 'ItemCategory',
    targetType: 'ITEM_CATEGORY',
    label: '物料分类',
    categoryStrategy: 'HIERARCHICAL',
  },
  {
    code: 'OperationType',
    targetType: 'OPERATION_TYPE',
    label: '工序类型',
    categoryStrategy: 'HIERARCHICAL',
  },
  {
    code: 'WorkCenterType',
    targetType: 'WORK_CENTER_TYPE',
    label: '工作中心类型',
    categoryStrategy: 'HIERARCHICAL',
  },
  {
    code: 'EquipmentType',
    targetType: 'EQUIPMENT_TYPE',
    label: '设备类型',
    categoryStrategy: 'HIERARCHICAL',
  },
  {
    code: 'SalesOrder',
    targetType: 'SALES_ORDER',
    label: '销售订单',
    categoryStrategy: 'FLAT',
  },
  {
    code: 'SalesOrderItem',
    targetType: 'SALES_ORDER_ITEM',
    label: '订单明细表',
    categoryStrategy: 'FLAT',
  },
  {
    code: 'Operation',
    targetType: 'OPERATION',
    label: '工序',
    categoryStrategy: 'FLAT',
  },
  {
    code: 'BomTemplate',
    targetType: 'BOM_TEMPLATE',
    label: 'BOM模板',
    categoryStrategy: 'HIERARCHICAL',
  },
];
