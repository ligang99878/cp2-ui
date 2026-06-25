/**
 * 物料 Item 表内置业务字段 —— 对齐 Prisma schema（apps/server/prisma/schema/mdm.prisma: model Item）。
 *
 * 这些字段与分类无关，所有分类下的物料天然拥有；
 * 在"属性定义面板"中以灰色 Chip 展示，标识不可由分类删除/新增。
 *
 * ⚠️ 修改本列表时须同步确认 Prisma Item 模型 & ITEM_META（@pane-mdg/shared）的一致性。
 */

export interface ItemBuiltinField {
  /** Prisma Item 模型中的字段名 */
  fieldName: string;
  /** 前端展示标签 */
  label: string;
}

/**
 * Item 模型对用户可见的内置业务字段列表。
 *
 * 字段选取原则：排除系统字段（id、tenantId、createdAt 等）和关系外键（categoryId），
 * 仅保留用户在物料详情中可直接查看/编辑的核心业务字段。
 */
export const ITEM_BUILTIN_FIELDS: ReadonlyArray<ItemBuiltinField> = [
  { fieldName: 'code', label: '编码' },
  { fieldName: 'name', label: '名称' },
  { fieldName: 'commonName', label: '通俗名' },
  { fieldName: 'baseUnitId', label: '基本计量单位' },
  { fieldName: 'description', label: '描述' },
];

/** 仅标签数组（用于纯展示场景） */
export const ITEM_BUILTIN_FIELD_LABELS: ReadonlyArray<string> = ITEM_BUILTIN_FIELDS.map(
  (f) => f.label,
);
