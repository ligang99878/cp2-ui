/**
 * 价格管理类型定义（Pricing Management Type Definitions）
 *
 * 从 pricing-api.ts 提取的类型和枚举常量，
 * 供 pricing-api.ts 及其他模块引用。
 */

export * from './pricing-standard-types';

// ── 枚举/常量 ──────────────────────────────────────────────────────

/** 价格表类型（Price List Type） */
export type PriceListType = 'MATERIAL' | 'OPERATION' | 'COMPOSITE';

/** 价格表状态（Price List Status） */
export type PriceListStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/** 客户协议状态（Agreement Status） */
export type AgreementStatus = 'DRAFT' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED';

/** 定价方式（Pricing Method） */
export type PricingMethod = 'FIXED' | 'PER_UNIT' | 'PER_AREA' | 'PER_WEIGHT' | 'PER_HOUR';

/** 定价对象类型（Target Type） */
export type TargetType = 'MATERIAL' | 'OPERATION';

/** 价格来源（Price Source） */
export type PriceSource = 'AGREEMENT' | 'PRICE_LIST' | 'NOT_FOUND';

// ── 价格表相关类型 ──────────────────────────────────────────────────

/** 价格表实体（Price List Entity） */
export interface PriceList {
  id: string;
  code: string;
  name: string;
  type: PriceListType;
  currency: string;
  status: PriceListStatus;
  version: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  description?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt?: string | null;
}

/** 价格表行项目（Price List Line） */
export interface PriceListLine {
  id: string;
  priceListId: string;
  targetType: TargetType;
  targetId: string;
  targetCode: string;
  targetName?: string;
  customerId?: string | null;
  customerGroup?: string | null;
  materialGroup?: string | null;
  pricingMethod: PricingMethod;
  unitPrice: number;
  unit: string;
  minQty?: number | null;
  maxQty?: number | null;
  priority: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

/** 创建价格表请求体（Create Price List Payload） */
export interface CreatePriceListPayload {
  code: string;
  name: string;
  type: PriceListType;
  currency?: string;
  effectiveFrom: string;
  effectiveTo?: string;
  description?: string;
}

/** 更新价格表请求体（Update Price List Payload） */
export interface UpdatePriceListPayload {
  code?: string;
  name?: string;
  type?: PriceListType;
  currency?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  description?: string;
}

/** 创建行项目请求体（Create Price List Line Payload） */
export interface CreatePriceListLinePayload {
  targetType: TargetType;
  targetId: string;
  targetCode: string;
  customerId?: string;
  customerGroup?: string;
  materialGroup?: string;
  pricingMethod: PricingMethod;
  unitPrice: number;
  unit: string;
  minQty?: number;
  maxQty?: number;
  priority?: number;
  effectiveFrom: string;
  effectiveTo?: string;
}

/** 价格表查询参数（Price List Query Params） */
export interface PriceListQueryParams {
  page?: number;
  pageSize?: number;
  type?: PriceListType;
  status?: PriceListStatus;
  search?: string;
}

// ── 客户协议相关类型 ────────────────────────────────────────────────

/** 客户协议实体（Customer Agreement Entity） */
export interface CustomerAgreement {
  id: string;
  customerId: string;
  customerName: string;
  code: string;
  name: string;
  status: AgreementStatus;
  effectiveFrom: string;
  effectiveTo: string;
  description?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt?: string | null;
}

/** 协议行项目（Agreement Line） */
export interface AgreementLine {
  id: string;
  agreementId: string;
  targetType: TargetType;
  targetId: string;
  targetCode: string;
  targetName: string;
  pricingMethod: PricingMethod;
  unitPrice: number;
  unit: string;
  discountRate?: number | null;
  minQty?: number | null;
  maxQty?: number | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

/** 创建协议请求体（Create Agreement Payload） */
export interface CreateAgreementPayload {
  customerId: string;
  customerName: string;
  code: string;
  name: string;
  effectiveFrom: string;
  effectiveTo: string;
  description?: string;
}

/** 更新协议请求体（Update Agreement Payload） */
export interface UpdateAgreementPayload {
  customerId?: string;
  customerName?: string;
  code?: string;
  name?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  description?: string;
}

/** 创建协议行项目请求体（Create Agreement Line Payload） */
export interface CreateAgreementLinePayload {
  targetType: TargetType;
  targetId: string;
  targetCode: string;
  targetName: string;
  pricingMethod: PricingMethod;
  unitPrice: number;
  unit: string;
  discountRate?: number;
  minQty?: number;
  maxQty?: number;
  effectiveFrom: string;
  effectiveTo?: string;
}

/** 协议查询参数（Agreement Query Params） */
export interface AgreementQueryParams {
  page?: number;
  pageSize?: number;
  status?: AgreementStatus;
  customerId?: string;
  search?: string;
}

// ── 定价引擎相关类型 ────────────────────────────────────────────────

/** 单个定价查询项（Single Price Query Item） */
export interface PriceQueryItem {
  targetType: TargetType;
  targetId: string;
  quantity?: number;
  pricingMethod?: string;
}

/** 批量定价查询请求（Batch Price Query Payload） */
export interface PriceQueryPayload {
  customerId?: string;
  items: PriceQueryItem[];
  orderDate?: string;
}

/** 价格匹配条件（Price Condition） */
export interface PriceCondition {
  layer: string;
  description: string;
  matchedValue: string | number | null;
}

/** 单项价格匹配结果（Price Result Item） */
export interface PriceResultItem {
  targetId: string;
  targetType: TargetType;
  unitPrice: number;
  pricingMethod: PricingMethod;
  unit: string;
  source: PriceSource;
  sourceId: string | null;
  sourceName: string | null;
  priority: number;
  conditions: PriceCondition[];
}

/** 批量定价匹配响应（Batch Price Resolution Response） */
export interface PriceResultResponse {
  results: PriceResultItem[];
  resolvedAt: string;
}

/** 价格变更历史条目（Price History Entry） */
export interface PriceHistoryEntry {
  id: string;
  entityType: string;
  entityId: string;
  changeType: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  changedBy: string;
  changedAt: string;
  description?: string;
}

