/**
 * 标准价 & 选择器选项类型（Standard Price & Selector Option Types）
 *
 * 从 pricing-types.ts 提取，包含标准价管理、分类汇总、SKU 定价及下拉选项相关类型。
 */

import type { TargetType, PricingMethod } from './pricing-types';

// ── 标准价相关类型（Standard Price Types） ─────────────────────────

/** 价格方向（Price Direction）：销售 / 采购 */
export type PriceDirection = 'SALES' | 'PURCHASE';

/**
 * 标准价列表项（Standard Price List Item）
 *
 * 扁平展示物料/工序的当前标准价，支持多维条件定价（客户组/物料组/数量阶梯/方向/供应商）。
 */
export interface StandardPriceItem {
  /** 标准价记录 ID（standard price record ID）— 未定价时可能为 null */
  id?: string | null;
  /** 租户编码（tenant code） */
  tenantCode?: string;
  /** 价格方向（price direction）：SALES | PURCHASE */
  direction?: PriceDirection;
  /** 币种（currency） */
  currency?: string;
  /** 定价对象类型（target type）：MATERIAL | OPERATION */
  targetType: TargetType;
  /** 定价对象 ID（target ID：物料ID 或 工序ID） */
  targetId: string;
  /** 定价对象编码（target code：物料编码 或 工序编码） */
  targetCode: string;
  /** 定价对象名称（target name） */
  targetName?: string;
  /** 客户 ID（customer ID） */
  customerId?: string | null;
  /** 客户分组（customer group） */
  customerGroup?: string | null;
  /** 物料分组（material group） */
  materialGroup?: string | null;
  /** 供应商 ID（supplier ID）— 采购价格专用 */
  supplierId?: string | null;
  /** 供应商组（supplier group）— 采购价格专用 */
  supplierGroup?: string | null;
  /** 计费方式（pricing method） */
  pricingMethod?: PricingMethod | null;
  /** 当前单价（current unit price）— 未定价时为 null */
  unitPrice?: number | null;
  /** 计价单位（pricing unit） */
  unit?: string | null;
  /** 数量阶梯下限（quantity tier lower bound） */
  minQty?: number | null;
  /** 数量阶梯上限（quantity tier upper bound） */
  maxQty?: number | null;
  /** 优先级（priority — higher value takes precedence） */
  priority?: number;
  /** 生效起始日期（effective from） */
  effectiveFrom?: string | null;
  /** 生效截止日期（effective to） */
  effectiveTo?: string | null;
  /** 价格版本号（price version） — 由历史记录数派生 */
  version?: number | null;
  /** 是否已配置定价（has pricing flag） */
  hasPricing?: boolean;
}

/** 标准价历史条目（Standard Price History Item） */
export interface StandardPriceHistoryItem {
  /** 历史记录 ID（history record ID） */
  id: string;
  /** 价格版本号（price version） */
  version: number;
  /** 历史快照单价（historical snapshot unit price） */
  unitPrice: number;
  /** 计费方式（pricing method） */
  pricingMethod: string;
  /** 计价单位（pricing unit） */
  unit?: string;
  /** 价格表名称（price list name）— 用于历史溯源 */
  priceListName?: string;
  /** 生效起始日期（effective from） */
  effectiveFrom?: string | null;
  /** 生效截止日期（effective to） */
  effectiveTo?: string | null;
  /** 操作人（created by user ID） */
  createdBy?: string;
  /** 创建时间（created at） */
  createdAt?: string;
}

/**
 * 调价请求体（Adjust Standard Price Payload）
 *
 * 基础字段必填（targetType / targetId / targetCode / newUnitPrice / effectiveFrom），
 * 高级条件维度全部可选（direction / customerGroup / materialGroup / supplierId /
 * supplierGroup / minQty / maxQty / effectiveTo），用于配置多维条件定价。
 */
export interface AdjustStandardPricePayload {
  /** 定价对象类型（target type）：MATERIAL | OPERATION */
  targetType: string;
  /** 定价对象 ID（target ID） */
  targetId: string;
  /** 定价对象编码（target code） */
  targetCode: string;
  /** 定价对象名称（target name） */
  targetName?: string;
  /** 新单价（new unit price） — 前端命名，发送时映射为后端 unitPrice */
  newUnitPrice: number;
  /** 计费方式（pricing method） */
  pricingMethod?: string;
  /** 计价单位（pricing unit） */
  unit?: string;
  /** 生效起始日期（effective from，YYYY-MM-DD） */
  effectiveFrom: string;
  /** 调价原因（reason，仅前端审计用途） */
  reason?: string;
  // ── 高级条件定价字段（Advanced Conditional Pricing Fields） ──────
  /** 价格方向（price direction）：SALES | PURCHASE，默认 SALES */
  direction?: string;
  /** 客户分组（customer group） — 销售方向条件 */
  customerGroup?: string;
  /** 物料分组（material group） — 通用条件 */
  materialGroup?: string;
  /** 供应商 ID（supplier ID） — 采购方向条件 */
  supplierId?: string;
  /** 供应商组（supplier group） — 采购方向条件 */
  supplierGroup?: string;
  /** 数量阶梯下限（min quantity tier） */
  minQty?: number;
  /** 数量阶梯上限（max quantity tier） */
  maxQty?: number;
  /** 生效截止日期（effective to，YYYY-MM-DD），留空表示长期有效 */
  effectiveTo?: string;
}

/** 标准价查询参数（Standard Price Query Params） */
export interface StandardPriceQueryParams {
  /** 关键字（target code 模糊匹配） */
  keyword?: string;
  /** 定价对象类型筛选（MATERIAL | OPERATION） */
  targetType?: string;
  /** 价格方向筛选（SALES | PURCHASE） */
  direction?: string;
  /** 页码（page） */
  page?: number;
  /** 每页大小（page size） */
  pageSize?: number;
}

/** 标准价分页响应（Standard Price Paginated Response） */
export interface StandardPricePagedResult {
  /** 数据列表（list） */
  data: StandardPriceItem[];
  /** 总数（total） */
  total: number;
  /** 页码（page） */
  page: number;
  /** 每页大小（page size） */
  pageSize: number;
}

/** 分类摘要（Category summary for tree navigation） */
export interface PricingCategorySummary {
  /** 分类 ID（category id） */
  id: string;
  /** 分类名称（category name） */
  name: string;
  /** 父分类 ID（parent id），根节点为 null */
  parentId: string | null;
  /** 排序序号（sort order） */
  sortOrder?: number;
}

/** 按分类查询的标准价行数据（Standard price row with target info） */
export interface StandardPriceByCategoryRow {
  /** 定价对象 ID（target id：物料ID 或 工序ID） */
  targetId: string;
  /** 定价对象编码（target code） */
  targetCode: string;
  /** 定价对象名称（target name） */
  targetName: string;
  /** 所属分类 ID（category id） */
  categoryId?: string;
  /** 标准价记录 ID（standard price record id），未定价时为 null */
  standardPriceId?: string | null;
  /** 当前单价（current unit price），未定价时为 null */
  unitPrice?: number | null;
  /** 币种（currency） */
  currency?: string | null;
  /** 计价单位（pricing unit） */
  unit?: string | null;
  /** 计费方式（pricing method） */
  pricingMethod?: string | null;
  /** 价格方向（price direction）：SALES | PURCHASE */
  direction?: string | null;
  /** 优先级（priority — higher value takes precedence） */
  priority?: number | null;
  /** 生效起始日期（effective from） */
  effectiveFrom?: string | null;
  /** 生效截止日期（effective to） */
  effectiveTo?: string | null;
}

/** 按分类查询标准价的参数（Query params for by-category） */
export interface StandardPriceByCategoryParams {
  /** 定价对象类型（target type）：MATERIAL | OPERATION */
  targetType: 'MATERIAL' | 'OPERATION';
  /** 分类 ID 过滤（category id filter），null 表示未分类 */
  categoryId?: string | null;
  /** 价格方向（price direction）：SALES | PURCHASE */
  direction?: 'SALES' | 'PURCHASE';
  /** 关键字（target code/name 模糊匹配） */
  keyword?: string;
  /** 页码（page） */
  page?: number;
  /** 每页大小（page size） */
  pageSize?: number;
}

/** 分页响应通用结构（Paginated Response） */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ── SKU 行内定价类型（SKU Inline Pricing Types） ─────────────────────

/**
 * SKU 定价行（SKU pricing row）
 *
 * 用于物料行展开后的 SKU 子表，展示该物料下所有 SKU 及其独立定价；
 * `hasPricing=false` 时表示该 SKU 当前继承物料级标准价。
 */
export interface SkuPricingRow {
  /** SKU 记录 ID（sku id） */
  id: string;
  /** SKU 编码（sku code） */
  skuCode: string;
  /** SKU 名称（sku name） */
  skuName: string;
  /** 所属物料 ID（item id） */
  itemId: string;
  /** 所属物料编码（item code） */
  itemCode: string;
  /** 所属物料名称（item name） */
  itemName: string;
  /** 变体规格（variant specs，{ key: value } 字典） */
  variantSpecs: Record<string, unknown>;
  /** 条码（barcode） */
  barcode?: string;
  /** 当前 SKU 独立单价（unit price），无独立定价时为 null */
  unitPrice?: number | null;
  /** 计费方式（pricing method） */
  pricingMethod?: string | null;
  /** 价格方向（direction）：SALES | PURCHASE */
  direction?: string | null;
  /** 生效起始日期（effective from） */
  effectiveFrom?: string | null;
  /** 是否已配置独立定价（has pricing flag） */
  hasPricing: boolean;
}

// ── 选择器选项类型（Selector Option Types） ─────────────────────────

/** 业务伙伴选项条目（Partner Option Item） — 用于客户/供应商下拉选择 */
export interface PartnerOptionItem {
  /** 业务伙伴 ID（partner id） */
  id: string;
  /** 业务伙伴编码（partner code） */
  code: string;
  /** 业务伙伴名称（partner name） */
  name: string;
}

/** 物料选项条目（Material Option Item） */
export interface MaterialOptionItem {
  /** 物料 ID（material id） */
  id: string;
  /** 物料编码（material code） */
  code: string;
  /** 物料名称（material name） */
  name: string;
}

/** 物料分类摘要（Material Category Summary） — 树形结构节点 */
export interface MaterialCategorySummary {
  /** 分类 ID（category id） */
  id: string;
  /** 分类编码（category code） */
  code: string;
  /** 分类名称（category name） */
  name: string;
  /** 子分类列表（children） */
  children?: MaterialCategorySummary[];
}

/** 工序选项条目（Operation Option Item） */
export interface OperationOptionItem {
  /** 工序 ID（operation id） */
  id: string;
  /** 工序编码（operation code） */
  code: string;
  /** 工序名称（operation name） */
  name: string;
}

/** 选项查询参数（Option Query Params） */
export interface OptionQueryParams {
  /** 关键字搜索（keyword search） */
  keyword?: string;
  /** 每页大小（page size） */
  pageSize?: number;
}

/** 物料选项查询参数（Material Option Query Params） */
export interface MaterialOptionQueryParams extends OptionQueryParams {
  /** 分类 ID 过滤（category id filter） */
  categoryId?: string;
}

/** 物料/工序分页响应（Material/Operation Paged Result） */
export interface OptionPagedResult<T> {
  /** 数据列表（list） */
  data: T[];
}
