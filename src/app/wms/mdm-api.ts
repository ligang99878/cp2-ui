import type {
  MdgPaginatedResponse,
  MdgListParams,
  MdgItemCategory,
  MdgItemListItem,
  MdgItemDetail,
  MdgOrderContext,
  MdgUnitOfMeasure,
  MdgUnitConversion,
  MdgLocationType,
} from '@pane-wms/shared';

import { mdmApiClient } from './api-client';

/**
 * MDM 前端直调 API
 *
 * 所有接口均为只读 GET，JWT token 由 mdmApiClient 自动附加。
 * 替代原有的 WMS 后端代理（/wms/mdm/*），直接请求 MDM 服务。
 */
export const mdmApi = {
  // ── 物料分类 ──

  /** 获取物料分类树（item-categories 树） */
  // 后端 ItemCategoriesController 注册在 @Controller('api/item-categories')，
  // globalPrefix=mdm，最终路径为 /mdm/api/item-categories/tree。
  // mdmApiClient.baseURL=/mdm，前端路径 /api/item-categories/tree
  // 直接对应后端最终路径 /mdm/api/item-categories/tree。
  async getItemCategoryTree(): Promise<MdgItemCategory[]> {
    const res = await mdmApiClient.get<MdgItemCategory[]>('/api/item-categories/tree');
    return res.data;
  },

  // ── 物料 ──

  /** 获取物料列表（分页） */
  async getItems(params?: MdgListParams & { categoryId?: string }): Promise<MdgPaginatedResponse<MdgItemListItem>> {
    const res = await mdmApiClient.get<MdgPaginatedResponse<MdgItemListItem>>('/api/items', { params });
    return res.data;
  },

  /** 获取物料详情（含扩展属性） */
  async getItemDetail(itemId: string): Promise<MdgItemDetail> {
    const res = await mdmApiClient.get<MdgItemDetail>(`/api/items/${itemId}/detail`);
    return res.data;
  },

  /** 获取物料订单上下文（聚合 API：物料+BOM+工艺路线+SKU） */
  async getItemOrderContext(itemId: string): Promise<MdgOrderContext> {
    const res = await mdmApiClient.get<MdgOrderContext>(`/api/items/${itemId}/order-context`);
    return res.data;
  },

  // ── 计量单位 ──

  /** 获取计量单位列表 */
  async getUnitsOfMeasure(params?: MdgListParams): Promise<MdgPaginatedResponse<MdgUnitOfMeasure>> {
    const res = await mdmApiClient.get<MdgPaginatedResponse<MdgUnitOfMeasure>>('/api/units-of-measure', { params });
    return res.data;
  },

  /** 获取单位换算规则 */
  async getUnitConversions(params?: MdgListParams): Promise<MdgPaginatedResponse<MdgUnitConversion>> {
    const res = await mdmApiClient.get<MdgPaginatedResponse<MdgUnitConversion>>('/api/unit-conversions', { params });
    return res.data;
  },

  // ── 存储位置类型（覆盖所有层级：仓库/区域/通道/货架/库位等） ──

  /** 获取存储位置类型列表 */
  async getLocationTypes(params?: MdgListParams): Promise<MdgPaginatedResponse<MdgLocationType>> {
    const res = await mdmApiClient.get<MdgPaginatedResponse<MdgLocationType>>('/warehouse-types', { params });
    return res.data;
  },
};
