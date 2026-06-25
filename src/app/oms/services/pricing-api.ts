/**
 * 价格管理 API 封装（Pricing Management API Service）
 *
 * 封装 Pricing 独立域后端价格表、客户协议、定价引擎相关 API 调用。
 * 类型定义已提取至 pricing-types.ts；标准价/选择器 API 已提取至 pricing-selector-api.ts。
 */

export * from './pricing-types';
export {
  getStandardPrices,
  getStandardPriceHistory,
  adjustStandardPrice,
  getItemCategoriesForPricing,
  getOperationCategoriesForPricing,
  getStandardPricesByCategory,
  getSkusWithPricing,
  fetchCustomerOptions,
  fetchSupplierOptions,
  fetchBusinessPartnerOptions,
  fetchMaterialOptions,
  fetchMaterialCategories,
  fetchOperationOptions,
} from './pricing-selector-api';

import type {
  PriceList,
  PriceListLine,
  PriceListQueryParams,
  CreatePriceListPayload,
  UpdatePriceListPayload,
  CreatePriceListLinePayload,
  CustomerAgreement,
  AgreementLine,
  AgreementQueryParams,
  CreateAgreementPayload,
  UpdateAgreementPayload,
  CreateAgreementLinePayload,
  PriceQueryPayload,
  PriceResultResponse,
  PriceHistoryEntry,
  PaginatedResponse,
} from './pricing-types';

import { apiClient } from '@/api-client';

// ── 价格表 API ──────────────────────────────────────────────────────

/** 获取价格表列表（fetch price lists） */
export async function fetchPriceLists(params?: PriceListQueryParams): Promise<PaginatedResponse<PriceList>> {
  const response = await apiClient.get('/pricing/price-lists', { params });
  return response.data;
}

/** 获取价格表详情（含行项目）（fetch price list detail with lines） */
export async function fetchPriceListDetail(id: string): Promise<PriceList & { lines: PriceListLine[] }> {
  const response = await apiClient.get(`/pricing/price-lists/${id}`);
  return response.data;
}

/** 创建价格表（create price list） */
export async function createPriceList(payload: CreatePriceListPayload): Promise<PriceList> {
  const response = await apiClient.post('/pricing/price-lists', payload);
  return response.data;
}

/** 更新价格表（update price list） */
export async function updatePriceList(id: string, payload: UpdatePriceListPayload): Promise<PriceList> {
  const response = await apiClient.put(`/pricing/price-lists/${id}`, payload);
  return response.data;
}

/** 发布价格表（publish price list） */
export async function publishPriceList(id: string): Promise<PriceList> {
  const response = await apiClient.post(`/pricing/price-lists/${id}/publish`);
  return response.data;
}

/** 归档价格表（archive price list） */
export async function archivePriceList(id: string): Promise<PriceList> {
  const response = await apiClient.post(`/pricing/price-lists/${id}/archive`);
  return response.data;
}

/** 批量添加行项目（batch add price list lines） */
export async function addPriceListLines(id: string, lines: CreatePriceListLinePayload[]): Promise<PriceListLine[]> {
  const response = await apiClient.post(`/pricing/price-lists/${id}/lines`, lines);
  return response.data;
}

/** 删除行项目（remove price list line） */
export async function removePriceListLine(priceListId: string, lineId: string): Promise<void> {
  await apiClient.delete(`/pricing/price-lists/${priceListId}/lines/${lineId}`);
}

// ── 客户协议 API ────────────────────────────────────────────────────

/** 获取协议列表（fetch customer agreements） */
export async function fetchAgreements(params?: AgreementQueryParams): Promise<PaginatedResponse<CustomerAgreement>> {
  const response = await apiClient.get('/pricing/customer-agreements', { params });
  return response.data;
}

/** 获取协议详情（含行项目）（fetch agreement detail with lines） */
export async function fetchAgreementDetail(id: string): Promise<CustomerAgreement & { lines: AgreementLine[] }> {
  const response = await apiClient.get(`/pricing/customer-agreements/${id}`);
  return response.data;
}

/** 创建协议（create customer agreement） */
export async function createAgreement(payload: CreateAgreementPayload): Promise<CustomerAgreement> {
  const response = await apiClient.post('/pricing/customer-agreements', payload);
  return response.data;
}

/** 更新协议（update customer agreement） */
export async function updateAgreement(id: string, payload: UpdateAgreementPayload): Promise<CustomerAgreement> {
  const response = await apiClient.put(`/pricing/customer-agreements/${id}`, payload);
  return response.data;
}

/** 激活协议（activate agreement） */
export async function activateAgreement(id: string): Promise<CustomerAgreement> {
  const response = await apiClient.post(`/pricing/customer-agreements/${id}/activate`);
  return response.data;
}

/** 终止协议（terminate agreement） */
export async function terminateAgreement(id: string): Promise<CustomerAgreement> {
  const response = await apiClient.post(`/pricing/customer-agreements/${id}/terminate`);
  return response.data;
}

/** 批量添加协议行项目（batch add agreement lines） */
export async function addAgreementLines(id: string, lines: CreateAgreementLinePayload[]): Promise<AgreementLine[]> {
  const response = await apiClient.post(`/pricing/customer-agreements/${id}/lines`, lines);
  return response.data;
}

/** 删除协议行项目（remove agreement line） */
export async function removeAgreementLine(agreementId: string, lineId: string): Promise<void> {
  await apiClient.delete(`/pricing/customer-agreements/${agreementId}/lines/${lineId}`);
}

// ── 定价引擎 API ────────────────────────────────────────────────────

/** 批量价格匹配（batch price resolution） */
export async function resolvePrice(payload: PriceQueryPayload): Promise<PriceResultResponse> {
  const response = await apiClient.post('/pricing/engine/resolve', payload);
  return response.data;
}

/** 获取价格变更历史（fetch price change history） */
export async function fetchPriceHistory(
  entityType: string,
  entityId: string,
  page?: number,
  pageSize?: number,
): Promise<PaginatedResponse<PriceHistoryEntry>> {
  const response = await apiClient.get(`/pricing/engine/history/${entityType}/${entityId}`, {
    params: { page, pageSize },
  });
  return response.data;
}
