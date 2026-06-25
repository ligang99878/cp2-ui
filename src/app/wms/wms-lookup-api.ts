/**
 * WMS Lookups API（WMS 查询端点）
 *
 * 通过 mdmApiClient 调用同源后端 /mdm/wms/lookups/* 端点，
 * 替代原先经过旧 `/api/mdm` 代理的物料/分类/库位类型接口。
 * mdmApiClient.baseURL = '/mdm'，故相对路径为 /wms/lookups/*。
 */
import type { MdgItemCategory } from '@pane-wms/shared';

import { mdmApiClient } from './api-client';

// ── 物料摘要类型（对应后端 MdmItemSummary） ──

/** 物料摘要（WMS lookups 端点返回） */
export interface WmsLookupItem {
  /** 物料 ID */
  id: string;
  /** 物料编码 */
  code: string;
  /** 物料名称 */
  name: string;
  /** 物料描述 */
  description?: string;
  /** 计量单位 */
  unitOfMeasure?: string;
  /** 状态 */
  status?: string;
}

/** 物料分页查询响应（WMS lookups 端点返回） */
export interface WmsLookupItemsResponse {
  /** 数据列表 */
  data: WmsLookupItem[];
  /** 总记录数 */
  total: number;
}

/** 物料查询参数 */
export interface WmsLookupItemsParams {
  /** 关键词搜索 */
  keyword?: string;
  /** 分类 ID 筛选 */
  categoryId?: string;
  /** 页码 */
  page?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 状态筛选 */
  status?: string;
}

// ── 库位类型摘要（对应后端 MdmLocationTypeSummary） ──

/** 库位类型摘要（WMS lookups 端点返回） */
export interface WmsLookupLocationType {
  /** 库位类型 ID */
  id: string;
  /** 编码 */
  code: string;
  /** 名称 */
  name: string;
  /** 是否启用 */
  isActive: boolean;
  /** 描述（可选） */
  description?: string;
}

/** 库位类型分页查询响应 */
export interface WmsLookupLocationTypesResponse {
  /** 数据列表 */
  data: WmsLookupLocationType[];
  /** 总记录数 */
  total: number;
}

/** 库位类型查询参数 */
export interface WmsLookupLocationTypesParams {
  /** 关键词搜索（匹配 code/name） */
  keyword?: string;
  /** 是否启用过滤 */
  isActive?: boolean;
  /** 页码 */
  page?: number;
  /** 每页条数 */
  pageSize?: number;
}

/**
 * WMS Lookups API 客户端（WMS 查询端点客户端）
 *
 * 调用后端 WMS lookups 专用端点，避免前端直接跨域调用 MDM 物料/分类/库位类型接口。
 */
export const wmsLookupApi = {
  /**
   * 获取物料分类树（用于库存筛选）
   * 后端端点：GET /mdm/wms/lookups/item-categories/tree
   */
  async getItemCategoryTree(): Promise<MdgItemCategory[]> {
    const res = await mdmApiClient.get<MdgItemCategory[]>(
      '/wms/lookups/item-categories/tree',
    );
    return res.data;
  },

  /**
   * 分页查询物料（用于物料选择器）
   * 后端端点：GET /mdm/wms/lookups/items
   */
  async getItems(params?: WmsLookupItemsParams): Promise<WmsLookupItemsResponse> {
    const res = await mdmApiClient.get<WmsLookupItemsResponse>(
      '/wms/lookups/items',
      { params },
    );
    return res.data;
  },

  /**
   * 分页查询库位类型（用于库位类型选择器）
   * 后端端点：GET /mdm/wms/lookups/location-types
   */
  async getLocationTypes(
    params?: WmsLookupLocationTypesParams,
  ): Promise<WmsLookupLocationTypesResponse> {
    const res = await mdmApiClient.get<WmsLookupLocationTypesResponse>(
      '/wms/lookups/location-types',
      { params },
    );
    return res.data;
  },
};
