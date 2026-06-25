/**
 * MDM 物料适配器（MDM Item Adapter）
 *
 * 对接 WMS 后端「采购物料目录」端点（实际数据来源于 MDM 物料主数据 master data）：
 *   - GET /purchase-orders/item-categories  分类树扁平列表
 *   - GET /purchase-orders/items            物料分页列表
 *
 * 与现有 PurchaseOrderLinesGrid 内联实现保持完全一致的请求路径与字段映射，
 * 以便平滑替换内联 MaterialPickerModal。
 */

import { apiClient } from '../../../../api-client';
import type {
  CategoryNode,
  IPickerAdapter,
  PickerItem,
  PickerQueryParams,
  PickerQueryResult,
} from '../types';

// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/**
 * MDM 物料对象（MDM Item，UI 层视图）
 *
 * id / code / name 来自 PickerItem，描述、单位、状态由 MDM 后端返回。
 */
export interface MdmItem extends PickerItem {
  /** 物料 ID（Item id） */
  id: string;
  /** 物料编码（Item code） */
  code: string;
  /** 物料名称（Item name） */
  name: string;
  /** 物料描述（Item description） */
  description?: string;
  /** 默认单位（Default unit of measure） */
  unitOfMeasure?: string;
  /** 状态（Status，如 active / inactive） */
  status?: string;
}

/** 分类后端响应（Category response from backend） */
interface MdmCategoryResponse {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder?: number;
}

/** 物料列表分页响应（Items list paginated response） */
interface MdmItemListResponse {
  data: MdmItem[];
  total: number;
}

// ============================================================================
// 适配器实现（Adapter Implementation）
// ============================================================================

/**
 * mdmItemAdapter — MDM 物料数据源适配器（singleton）
 */
export const mdmItemAdapter: IPickerAdapter<MdmItem> = {
  cacheKey: 'mdm-items',

  async getCategories(): Promise<CategoryNode[]> {
    const res = await apiClient.get<MdmCategoryResponse[]>(
      '/purchase-orders/item-categories',
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async queryItems(params: PickerQueryParams): Promise<PickerQueryResult<MdmItem>> {
    const query: Record<string, string | number> = {
      page: params.page,
      pageSize: params.pageSize,
    };
    if (params.categoryId) query.categoryId = params.categoryId;
    if (params.keyword) query.keyword = params.keyword;

    const res = await apiClient.get<MdmItemListResponse>('/purchase-orders/items', {
      params: query,
    });
    const body = res.data;
    return {
      data: Array.isArray(body?.data) ? body.data : [],
      total: typeof body?.total === 'number' ? body.total : 0,
    };
  },

  getDisplayLabel(item: MdmItem): string {
    return `${item.code} - ${item.name}`;
  },

  getRowKey(item: MdmItem): string {
    return item.id;
  },
};
