/**
 * 库存估值 API 封装（Inventory Valuation API Service）
 *
 * 封装估值方法管理、估值计算、估值记录查询相关 API 调用。
 */
import { apiClient } from '@/api-client';

// ── 枚举/常量（Enums / Constants） ─────────────────────────────────────

/** 估值方法类型（Valuation Method Type） */
export type ValuationMethodType = 'STANDARD_COST' | 'MOVING_AVERAGE' | 'FIFO' | 'WEIGHTED_AVERAGE';

/** 估值来源类型（Valuation Source Type） */
export type ValuationSourceType = 'PURCHASE' | 'PRODUCTION' | 'ADJUSTMENT' | 'TRANSFER';

// ── 估值方法相关类型（Valuation Method Types） ─────────────────────────────

/** 估值方法实体（Valuation Method Entity） */
export interface ValuationMethod {
  id: string;
  code: string;
  name: string;
  type: ValuationMethodType;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
}

/** 创建估值方法请求体（Create Valuation Method Payload） */
export interface CreateValuationMethodPayload {
  code: string;
  name: string;
  type: ValuationMethodType;
  isDefault?: boolean;
  isActive?: boolean;
}

/** 更新估值方法请求体（Update Valuation Method Payload） */
export interface UpdateValuationMethodPayload {
  code?: string;
  name?: string;
  type?: ValuationMethodType;
  isDefault?: boolean;
  isActive?: boolean;
}

// ── 估值计算相关类型（Valuation Calculation Types） ─────────────────────────

/** 估值计算请求体（Calculate Valuation Payload） */
export interface CalculateValuationPayload {
  itemId: string;
  warehouseId?: string;
  methodId: string;
  quantity: number;
  unitCost: number;
}

/** 估值计算结果（Valuation Calculation Result） */
export interface ValuationResult {
  unitCost: number;
  totalValue: number;
  methodType: ValuationMethodType;
}

// ── 估值记录相关类型（Valuation Record Types） ─────────────────────────────

/** 估值记录实体（Valuation Record Entity） */
export interface ValuationRecord {
  id: string;
  itemCode: string;
  warehouseId?: string | null;
  methodType: ValuationMethodType;
  unitCost: number;
  quantity: number;
  totalValue: number;
  sourceType: ValuationSourceType;
  valuationDate: string;
  createdAt: string;
}

/** 估值记录查询参数（Valuation Record Query Params） */
export interface ValuationRecordQueryParams {
  itemId?: string;
  warehouseId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

/** 分页响应结构（Paginated Response） */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ── 估值方法 API（Valuation Method API） ───────────────────────────────────

/** 获取估值方法列表（fetch valuation methods） */
export async function fetchValuationMethods(): Promise<ValuationMethod[]> {
  const response = await apiClient.get('/wms/pricing/valuation/methods');
  return response.data;
}

/** 创建估值方法（create valuation method） */
export async function createValuationMethod(payload: CreateValuationMethodPayload): Promise<ValuationMethod> {
  const response = await apiClient.post('/wms/pricing/valuation/methods', payload);
  return response.data;
}

/** 更新估值方法（update valuation method） */
export async function updateValuationMethod(id: string, payload: UpdateValuationMethodPayload): Promise<ValuationMethod> {
  const response = await apiClient.put(`/wms/pricing/valuation/methods/${id}`, payload);
  return response.data;
}

// ── 估值计算 API（Valuation Calculation API） ──────────────────────────────

/** 触发估值计算（trigger valuation calculation） */
export async function calculateValuation(payload: CalculateValuationPayload): Promise<ValuationResult> {
  const response = await apiClient.post('/wms/pricing/valuation/calculate', payload);
  return response.data;
}

// ── 估值记录 API（Valuation Record API） ───────────────────────────────────

/** 查询估值记录（fetch valuation records） */
export async function fetchValuationRecords(params?: ValuationRecordQueryParams): Promise<PaginatedResponse<ValuationRecord>> {
  const response = await apiClient.get('/wms/pricing/valuation/records', { params });
  return response.data;
}

/** 获取物料最新估值（fetch latest valuation for item） */
export async function fetchLatestValuation(itemId: string): Promise<ValuationRecord> {
  const response = await apiClient.get(`/wms/pricing/valuation/latest/${itemId}`);
  return response.data;
}
