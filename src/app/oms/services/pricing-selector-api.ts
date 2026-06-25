/**
 * 标准价与选择器选项 API（Standard Price & Selector Option API）
 *
 * 从 pricing-api.ts 提取的标准价管理、SKU 定价、选择器选项相关 API 函数。
 * 类型定义统一从 pricing-types.ts 导入。
 */

import type {
  PriceHistoryEntry,
  StandardPriceItem,
  StandardPriceQueryParams,
  StandardPricePagedResult,
  StandardPriceHistoryItem,
  AdjustStandardPricePayload,
  PricingCategorySummary,
  StandardPriceByCategoryRow,
  StandardPriceByCategoryParams,
  SkuPricingRow,
  PartnerOptionItem,
  MaterialOptionItem,
  MaterialCategorySummary,
  OperationOptionItem,
  OptionQueryParams,
  MaterialOptionQueryParams,
  OptionPagedResult,
} from './pricing-types';

import { apiClient, omsClient } from '@/api-client';

// ── 标准价 API（Standard Price API） ────────────────────────────────

/**
 * 标准价分页查询（fetch paginated standard prices）
 *
 * 返回扁平化的 { data, total } 结构，与 StandardPriceView 列表消费契约对齐。
 */
export async function getStandardPrices(
  params: StandardPriceQueryParams,
): Promise<StandardPricePagedResult> {
  const queryParams: Record<string, string | number | undefined> = {
    page: params.page,
    pageSize: params.pageSize,
    targetType: params.targetType || undefined,
    direction: params.direction || undefined,
    search: params.keyword || undefined,
  };

  const response = await omsClient.get('/standard-prices', { params: queryParams });
  const payload = response.data as {
    data?: StandardPriceItem[];
    meta?: { total?: number; page?: number; pageSize?: number };
  };
  const items = (payload?.data ?? []).map((item) => ({
    ...item,
    hasPricing: item.unitPrice !== null && item.unitPrice !== undefined,
  }));
  return {
    data: items,
    total: payload?.meta?.total ?? 0,
    page: payload?.meta?.page ?? params.page ?? 1,
    pageSize: payload?.meta?.pageSize ?? params.pageSize ?? 20,
  };
}

/**
 * 标准价历史查询（fetch standard price history）
 *
 * 通过 PriceHistory 引擎查询 entityType='STANDARD_PRICE' 的变更记录，
 * 按 targetType + targetId 关联（前端筛选）。
 */
export async function getStandardPriceHistory(
  targetType: string,
  targetId: string,
): Promise<StandardPriceHistoryItem[]> {
  try {
    const response = await apiClient.get(
      `/pricing/engine/history/STANDARD_PRICE/${targetId}`,
      { params: { page: 1, pageSize: 100 } },
    );
    const payload = response.data as { data?: PriceHistoryEntry[] };
    const records = payload?.data ?? [];
    return records.map((entry, index) => {
      const newValue = (entry.newValue ?? {}) as Record<string, unknown>;
      const oldValue = (entry.oldValue ?? {}) as Record<string, unknown>;
      const unitPriceField = (newValue.unitPrice ?? oldValue.unitPrice) as
        | { new?: number; old?: number }
        | number
        | undefined;
      const effectiveFromField = (newValue.effectiveFrom ?? oldValue.effectiveFrom) as
        | { new?: string; old?: string }
        | string
        | undefined;
      const pricingMethodField = (newValue.pricingMethod ?? oldValue.pricingMethod) as
        | { new?: string; old?: string }
        | string
        | undefined;
      const extractValue = <T>(field: T | { new?: T; old?: T } | undefined): T | undefined => {
        if (field && typeof field === 'object' && ('new' in field || 'old' in field)) {
          return (field as { new?: T; old?: T }).new ?? (field as { new?: T; old?: T }).old;
        }
        return field as T | undefined;
      };
      return {
        id: entry.id,
        version: records.length - index,
        unitPrice: Number(extractValue(unitPriceField) ?? 0),
        pricingMethod: String(extractValue(pricingMethodField) ?? ''),
        priceListName: '标准价',
        effectiveFrom: extractValue(effectiveFromField) as string | undefined,
        createdBy: entry.changedBy,
        createdAt: entry.changedAt,
      };
    });
  } catch {
    void targetType;
    return [];
  }
}

/**
 * 调整标准价（adjust / upsert standard price）
 *
 * 将前端 payload 映射为后端 AdjustPriceDto 格式（newUnitPrice → unitPrice），
 * 透传所有高级条件定价字段。
 */
export async function adjustStandardPrice(
  payload: AdjustStandardPricePayload,
): Promise<StandardPriceItem> {
  const body = {
    targetType: payload.targetType,
    targetId: payload.targetId,
    targetCode: payload.targetCode,
    direction: payload.direction || 'SALES',
    pricingMethod: payload.pricingMethod || 'PER_UNIT',
    unitPrice: payload.newUnitPrice,
    unit: payload.unit || '元',
    effectiveFrom: payload.effectiveFrom,
    customerGroup: payload.customerGroup || undefined,
    materialGroup: payload.materialGroup || undefined,
    supplierId: payload.supplierId || undefined,
    supplierGroup: payload.supplierGroup || undefined,
    minQty: payload.minQty,
    maxQty: payload.maxQty,
    effectiveTo: payload.effectiveTo || undefined,
  };

  const response = await omsClient.post('/standard-prices/adjust', body);
  return response.data as StandardPriceItem;
}

/** 获取物料分类树（Get item categories for pricing navigation） */
export async function getItemCategoriesForPricing(): Promise<PricingCategorySummary[]> {
  const response = await omsClient.get('/standard-prices/item-categories');
  const payload = response.data as
    | { data?: PricingCategorySummary[] }
    | PricingCategorySummary[]
    | undefined;
  if (Array.isArray(payload)) {
    return payload;
  }
  return payload?.data ?? [];
}

/** 获取工序分类树（Get operation categories for pricing navigation） */
export async function getOperationCategoriesForPricing(): Promise<PricingCategorySummary[]> {
  const response = await omsClient.get('/standard-prices/operation-categories');
  const payload = response.data as
    | { data?: PricingCategorySummary[] }
    | PricingCategorySummary[]
    | undefined;
  if (Array.isArray(payload)) {
    return payload;
  }
  return payload?.data ?? [];
}

/**
 * 按分类查询标准价列表（Query standard prices by category）
 *
 * 后端端点：GET /mdm/oms/standard-prices/by-category
 */
export async function getStandardPricesByCategory(
  params: StandardPriceByCategoryParams,
): Promise<{ data: StandardPriceByCategoryRow[]; total: number }> {
  const queryParams: Record<string, string | number | undefined> = {
    targetType: params.targetType,
    categoryId:
      params.categoryId === null
        ? 'null'
        : params.categoryId === undefined
          ? undefined
          : params.categoryId,
    direction: params.direction || undefined,
    keyword: params.keyword || undefined,
    page: params.page,
    pageSize: params.pageSize,
  };

  const response = await omsClient.get('/standard-prices/by-category', {
    params: queryParams,
  });
  const payload = response.data as {
    data?: StandardPriceByCategoryRow[];
    total?: number;
    meta?: { total?: number };
  };
  return {
    data: payload?.data ?? [],
    total: payload?.total ?? payload?.meta?.total ?? 0,
  };
}

/** 获取物料下 SKU 及其定价（Get SKUs with pricing for an item） */
export async function getSkusWithPricing(itemId: string): Promise<SkuPricingRow[]> {
  const response = await omsClient.get('/standard-prices/skus', { params: { itemId } });
  const payload = response.data as
    | { data?: SkuPricingRow[] }
    | SkuPricingRow[]
    | undefined;
  if (Array.isArray(payload)) {
    return payload;
  }
  return payload?.data ?? [];
}

// ── 选择器选项 API（Selector Option API） ───────────────────────────

/** 通用业务伙伴选项查询（fetch business partner options by role） */
export async function fetchBusinessPartnerOptions(
  role: 'CUSTOMER' | 'SUPPLIER' | 'SUBCONTRACTOR',
  params: OptionQueryParams = {},
): Promise<PartnerOptionItem[]> {
  const response = await apiClient.get('/api/business-partners', {
    params: {
      roles: role,
      keyword: params.keyword || undefined,
      pageSize: params.pageSize ?? 50,
    },
  });
  const body = response.data as {
    data?: Array<{ id: string; code?: string; name?: string }>;
  };
  const items = body?.data ?? [];
  return items.map((item) => ({
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
  }));
}

/** 通用业务伙伴选项查询（fetch business partner options by role - internal） */
async function fetchPartnerOptions(
  role: 'CUSTOMER' | 'SUPPLIER',
  params: OptionQueryParams = {},
): Promise<PartnerOptionItem[]> {
  const response = await apiClient.get('/api/business-partners', {
    params: {
      roles: role,
      keyword: params.keyword || undefined,
      pageSize: params.pageSize ?? 50,
    },
  });
  const body = response.data as {
    data?: Array<{ id: string; code?: string; name?: string }>;
  };
  const items = body?.data ?? [];
  return items.map((item) => ({
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
  }));
}

/** 获取客户选项列表（fetch customer options） */
export async function fetchCustomerOptions(
  params: OptionQueryParams = {},
): Promise<PartnerOptionItem[]> {
  const response = await apiClient.get('/pricing/customer-agreements/customer-options', {
    params: {
      keyword: params.keyword || undefined,
      pageSize: params.pageSize ?? 50,
    },
  });
  const body = response.data as Array<{ id: string; code?: string; name?: string }>;
  return body.map((item) => ({
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
  }));
}

/** 获取供应商选项列表（fetch supplier options） */
export async function fetchSupplierOptions(
  params: OptionQueryParams = {},
): Promise<PartnerOptionItem[]> {
  return fetchBusinessPartnerOptions('SUPPLIER', params);
}

/** 获取物料选项列表（fetch material options） */
export async function fetchMaterialOptions(
  params: MaterialOptionQueryParams = {},
): Promise<OptionPagedResult<MaterialOptionItem>> {
  const response = await apiClient.get('/api/items', {
    params: {
      keyword: params.keyword || undefined,
      itemCategoryId: params.categoryId || undefined,
      pageSize: params.pageSize ?? 50,
    },
  });
  const body = response.data as {
    data?: Array<{ id: string; code?: string; name?: string }>;
  };
  const items = (body?.data ?? []).map((item) => ({
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
  }));
  return { data: items };
}

/** 获取物料分类树（fetch material category tree） */
export async function fetchMaterialCategories(): Promise<MaterialCategorySummary[]> {
  const response = await apiClient.get('/api/item-categories', {
    params: { all: true, sortBy: 'sortOrder', sortOrder: 'asc' },
  });
  const body = response.data as {
    data?: Array<{
      id: string;
      code?: string;
      name?: string;
      children?: unknown[];
    }>;
  };
  const mapNode = (node: {
    id: string;
    code?: string;
    name?: string;
    children?: unknown[];
  }): MaterialCategorySummary => ({
    id: node.id,
    code: node.code ?? '',
    name: node.name ?? '',
    children: Array.isArray(node.children)
      ? (node.children as Array<{
          id: string;
          code?: string;
          name?: string;
          children?: unknown[];
        }>).map(mapNode)
      : undefined,
  });
  return (body?.data ?? []).map(mapNode);
}

/** 获取工序选项列表（fetch operation options） */
export async function fetchOperationOptions(
  params: OptionQueryParams = {},
): Promise<OptionPagedResult<OperationOptionItem>> {
  const response = await apiClient.get('/api/operations', {
    params: {
      keyword: params.keyword || undefined,
      pageSize: params.pageSize ?? 50,
    },
  });
  const body = response.data as {
    data?: Array<{ id: string; code?: string; name?: string }>;
  };
  const items = (body?.data ?? []).map((item) => ({
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
  }));
  return { data: items };
}
