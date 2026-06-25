/**
 * MDG API 响应类型定义（前后端共享）
 * 参考：docs/MDG对接文档.md v2.1
 */

// ── 通用分页响应 ──

export interface MdgPaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

// ── 通用查询参数 ──

export interface MdgListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ── 物料分类 ──

export interface MdgItemCategory {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  children: MdgItemCategory[];
}

// ── 物料 ──

export interface MdgItemListItem {
  id: string;
  code: string;
  name: string;
  categoryName: string;
  baseUnitName: string;
  specification: string;
  isActive: boolean;
}

export interface MdgItemDetail {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  category: { id: string; code: string; name: string };
  baseUnitId: string;
  baseUnit: { id: string; name: string };
  specification: string;
  description: string;
  isActive: boolean;
  glassAttr: Record<string, unknown> | null;
  semiGlassAttr: Record<string, unknown> | null;
  finishedGlassAttr: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ── 订单上下文（聚合 API） ──

export interface MdgBomRoutingLink {
  routingId: string;
  isDefault: boolean;
}

export interface MdgBomVersion {
  id: string;
  versionNumber: string;
}

export interface MdgBomLineItem {
  id: string;
  code: string;
  name: string;
  itemType: string;
}

export interface MdgBomLine {
  id: string;
  lineNumber: number;
  itemId: string;
  item: MdgBomLineItem;
  quantity: number;
  wasteRate: number;
}

export interface MdgBom {
  id: string;
  itemId: string;
  bomCode: string;
  bomRoutingLinks: MdgBomRoutingLink[];
  versions: MdgBomVersion[];
  lines: MdgBomLine[];
}

export interface MdgOperationParam {
  paramCode: string;
  paramName: string;
  paramType: 'text' | 'number' | 'select' | 'boolean' | 'image';
}

export interface MdgRoutingStep {
  id: string;
  stepNumber: number;
  isOptional: boolean;
  operation: { id: string; code: string; name: string };
  equipmentType?: { id: string; name: string };
  operationParams?: MdgOperationParam[];
}

export interface MdgRouting {
  id: string;
  itemId: string;
  routingCode: string;
  steps: MdgRoutingStep[];
}

export interface MdgFieldProfile {
  fieldName: string;
  displayName: string;
  required: boolean;
  sortOrder: number;
}

export interface MdgOrderContext {
  item: MdgItemDetail & {
    category: { id: string; code: string; name: string };
    baseUnit: { id: string; name: string; symbol?: string };
  };
  fieldProfiles: MdgFieldProfile[];
  bom: MdgBom | null;
  routing: MdgRouting | null;
}

// ── 计量单位 ──

export interface MdgUnitOfMeasure {
  id: string;
  code: string;
  name: string;
  symbol: string;
  category: string;
  isActive: boolean;
}

// ── 单位换算 ──

export interface MdgUnitConversion {
  id: string;
  fromUnitId: string;
  fromUnitName: string;
  toUnitId: string;
  toUnitName: string;
  conversionFactor: number;
  isActive: boolean;
}

// ── 存储位置类型（覆盖所有层级：仓库/区域/通道/货架/库位等） ──

export interface MdgLocationType {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}

// ── 向后兼容别名（下个主版本移除） ──
/** @deprecated Use MdgLocationType instead */
export type MdmWarehouseType = MdgLocationType;
/** @deprecated Use MdgPaginatedResponse instead */
export type MdmPaginatedResponse<T> = MdgPaginatedResponse<T>;
/** @deprecated Use MdgListParams instead */
export type MdmListParams = MdgListParams;
/** @deprecated Use MdgItemCategory instead */
export type MdmItemCategory = MdgItemCategory;
/** @deprecated Use MdgItemListItem instead */
export type MdmItemListItem = MdgItemListItem;
/** @deprecated Use MdgItemDetail instead */
export type MdmItemDetail = MdgItemDetail;
/** @deprecated Use MdgOrderContext instead */
export type MdmOrderContext = MdgOrderContext;
/** @deprecated Use MdgUnitOfMeasure instead */
export type MdmUnitOfMeasure = MdgUnitOfMeasure;
/** @deprecated Use MdgUnitConversion instead */
export type MdmUnitConversion = MdgUnitConversion;
