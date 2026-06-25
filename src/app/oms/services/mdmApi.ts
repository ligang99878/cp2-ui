import type {
  CategoryFieldProfileResponse,
  OperationParamsResponse,
  MaterialCategoryTreeResponse,
  PartnersLookupResponse,
  PartnerType,
} from './mdm.types';

import { apiClient } from '@/api-client';

/**
 * MDM 主数据 API 服务
 * 调用 OMS 后端 /mdm/* 接口，后端再转发到 MDM 服务
 */

/**
 * 按品类获取字段画像
 * 用于决定订单表单展示哪些字段
 * @param categoryId 品类ID
 * @returns 品类字段画像
 */
export async function getCategoryFieldProfile(
  categoryId: string,
): Promise<CategoryFieldProfileResponse> {
  const response = await apiClient.get<CategoryFieldProfileResponse>(
    '/mdm/category-field-profiles',
    {
      params: { categoryId },
    },
  );
  return response.data;
}

/**
 * 按工序获取参数模板
 * 用于工艺参数填写区动态渲染
 * @param operationId 工序ID
 * @returns 工序参数模板
 */
export async function getOperationParams(
  operationId: string,
): Promise<OperationParamsResponse> {
  const response = await apiClient.get<OperationParamsResponse>(
    '/mdm/operation-params',
    {
      params: { operationId },
    },
  );
  return response.data;
}

/**
 * 批量获取品类字段画像
 * @param categoryIds 品类ID列表
 * @returns 品类字段画像列表
 */
export async function getCategoryFieldProfilesBatch(
  categoryIds: string[],
): Promise<CategoryFieldProfileResponse[]> {
  return Promise.all(
    categoryIds.map((id) => getCategoryFieldProfile(id)),
  );
}

/**
 * 批量获取工序参数模板
 * @param operationIds 工序ID列表
 * @returns 工序参数模板列表
 */
export async function getOperationParamsBatch(
  operationIds: string[],
): Promise<OperationParamsResponse[]> {
  return Promise.all(
    operationIds.map((id) => getOperationParams(id)),
  );
}

/**
 * 获取物料分类树
 * 对应 MDM API: GET /item-categories/tree
 * @param materialTag 可选，按物料标签筛选: finished(成品)/semi_finished(半成品)/raw_material(原料)
 * @returns 物料分类树
 */
export async function getMaterialCategoryTree(
  materialTag?: string,
): Promise<MaterialCategoryTreeResponse> {
  const response = await apiClient.get<MaterialCategoryTreeResponse>(
    '/mdm/material-categories/tree',
    {
      params: materialTag ? { materialTag } : undefined,
    },
  );
  return response.data;
}

/**
 * 获取合作伙伴列表（快捷查询）
 * 对应 MDM API: GET /t-mdm/partners/lookup?partnerType={type}
 * @param partnerType 合作伙伴类型: customer(客户)/supplier(供应商)/carrier(承运商)
 * @returns 合作伙伴列表
 */
export async function getPartnersLookup(
  partnerType?: PartnerType,
): Promise<PartnersLookupResponse> {
  const response = await apiClient.get<PartnersLookupResponse>(
    '/mdm/partners/lookup',
    {
      params: partnerType ? { partnerType } : undefined,
    },
  );
  return response.data;
}
