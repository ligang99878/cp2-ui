/**
 * 本地物料适配器（Local Part Adapter）
 *
 * 对接 WMS 后端 GET /wms/local-parts 端点。
 *
 * 接口现状（Current backend behavior）：
 * - 后端返回所有 active 状态本地物料的扁平列表（一次返回全部，pageSize=500），
 *   尚未支持服务端 categoryId / keyword / page 查询参数。
 *
 * 适配策略（Adapter strategy）：
 * - 首次 queryItems 触发：拉取全部数据并缓存于内存 cache（in-memory cache）
 * - 后续 queryItems：从 cache 中按 keyword 过滤 + 切片（slice）模拟分页
 * - cache 在 invalidate() 调用后清空（用于父组件 confirm 完成后下次重新拉）
 *
 * TODO: 待后端升级为服务端分页（server-side pagination）后，移除客户端缓存与切片逻辑，
 *       直接将 keyword / page / pageSize 透传给后端。
 */

import { apiClient } from '../../../../api-client';
import type {
  IPickerAdapter,
  PickerItem,
  PickerQueryParams,
  PickerQueryResult,
} from '../types';

// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/**
 * 本地物料对象（Local Part，UI 层视图）
 *
 * 注：PickerItem 要求 code / name 字段；这里将后端的 partCode 映射为 code，
 *     mdgItemName 映射为 name（避免 UI 层在每个适配器都做特殊判断）。
 */
export interface LocalPart extends PickerItem {
  /** 本地物料 ID（Local part id） */
  id: string;
  /** 物料编码（映射自 partCode，Mapped from partCode） */
  code: string;
  /** 物料名称（映射自 mdgItemName，Mapped from mdgItemName, 可能为空） */
  name: string;

  /** 后端原始 partCode（Original partCode field from backend） */
  partCode: string;
  /** MDG 物料名称（MDG item name from backend，可能为空） */
  mdgItemName: string | null;
  /** MDG 分类名称（MDG category name from backend） */
  mdgCategoryName?: string | null;
  /** 变体标签（Variant label，如「红色 / L 号」） */
  variantLabel: string;
  /** 基本计量单位名称（Base unit name） */
  baseUnitName: string;
  /** 条码（Barcode） */
  barcode?: string | null;
  /** 状态（Status，如 active / disabled） */
  status?: string;
}

/**
 * 后端原始响应可能形态（Possible backend response shapes）：
 * - 直接数组：LocalPartRaw[]
 * - 单层包裹：{ data: LocalPartRaw[] } 或 { items: LocalPartRaw[] }
 * - 双层嵌套：{ data: { items: LocalPartRaw[] } }
 */
type LocalPartListResponse =
  | LocalPartRaw[]
  | { data?: LocalPartRaw[] | { items?: LocalPartRaw[] }; items?: LocalPartRaw[] };

/** 后端原始物料对象（Backend raw local-part shape） */
interface LocalPartRaw {
  id: string;
  partCode: string;
  mdgItemName: string | null;
  mdgCategoryName?: string | null;
  variantLabel: string;
  baseUnitName: string;
  barcode?: string | null;
  status?: string;
}

// ============================================================================
// 内部缓存（Internal cache）
// ============================================================================

/**
 * 全量数据缓存（Full dataset cache）
 *
 * 由于后端尚不支持服务端查询，所有 LocalPart 一次拉取后缓存于此。
 */
let cachedAll: LocalPart[] | null = null;
/** 进行中（in-flight）的 fetch Promise，避免并发重复请求（dedupe concurrent fetches） */
let inFlight: Promise<LocalPart[]> | null = null;

/**
 * 将后端原始对象映射为 PickerItem 形态（Map raw → LocalPart with code/name aliasing）
 */
function mapRawToLocalPart(raw: LocalPartRaw): LocalPart {
  return {
    ...raw,
    // PickerItem 要求的字段（Aliased fields required by PickerItem）
    code: raw.partCode,
    name: raw.mdgItemName ?? raw.partCode,
  };
}

/**
 * 拉取并缓存全量本地物料（Fetch & cache all local parts）
 */
async function fetchAllParts(): Promise<LocalPart[]> {
  if (cachedAll) return cachedAll;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const res = await apiClient.get<LocalPartListResponse>('/wms/local-parts', {
      params: { pageSize: 500, status: 'active' },
    });
    const body = res.data;

    // 兼容多种返回结构（Tolerant to several response shapes）：
    //   1) 直接数组（Array）
    //   2) { data: [...] }
    //   3) { items: [...] }
    //   4) { data: { items: [...] } }
    let raws: LocalPartRaw[] = [];
    if (Array.isArray(body)) {
      raws = body;
    } else if (body && typeof body === 'object') {
      if (Array.isArray(body.data)) {
        raws = body.data;
      } else if (Array.isArray(body.items)) {
        raws = body.items;
      } else if (
        body.data &&
        typeof body.data === 'object' &&
        Array.isArray(body.data.items)
      ) {
        raws = body.data.items;
      }
    }

    cachedAll = raws.map(mapRawToLocalPart);
    return cachedAll;
  })();

  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

/**
 * 失效缓存（Invalidate cache）
 *
 * 父组件在「新建本地物料 / 删除本地物料」后可调用此函数强制重新拉取。
 */
export function invalidateLocalPartCache(): void {
  cachedAll = null;
  inFlight = null;
}

// ============================================================================
// 适配器实现（Adapter Implementation）
// ============================================================================

/**
 * localPartAdapter — 本地物料数据源适配器（singleton）
 *
 * 注：本地物料无分类树（getCategories 返回 undefined），调用方应传 enableCategoryFilter=false
 *     或依赖 MaterialPickerModal 内部的 categoryFilterEnabled 判断自动隐藏分类面板。
 */
export const localPartAdapter: IPickerAdapter<LocalPart> = {
  cacheKey: 'wms-local-parts',

  // 显式不实现 getCategories（本地物料无分类树）
  // — 故意保留为 undefined，让 MaterialPickerModal 的 categoryFilterEnabled 自动降级

  async queryItems(
    params: PickerQueryParams,
  ): Promise<PickerQueryResult<LocalPart>> {
    // TODO: 待后端升级为服务端分页后移除客户端缓存逻辑
    const all = await fetchAllParts();

    // 关键字过滤（Keyword filter，大小写不敏感、跨多字段 OR）
    const keyword = params.keyword?.trim().toLowerCase() ?? '';
    const filtered = keyword
      ? all.filter(
          (p) =>
            (p.partCode ?? '').toLowerCase().includes(keyword) ||
            (p.mdgItemName ?? '').toLowerCase().includes(keyword) ||
            (p.variantLabel ?? '').toLowerCase().includes(keyword) ||
            (p.barcode ?? '').toLowerCase().includes(keyword),
        )
      : all;

    // 客户端分页切片（Client-side pagination slice）
    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const end = start + params.pageSize;
    return {
      data: filtered.slice(start, end),
      total,
    };
  },

  getDisplayLabel(item: LocalPart): string {
    const itemName = item.mdgItemName ?? '—';
    return `${itemName} / ${item.variantLabel} (${item.partCode})`;
  },

  getRowKey(item: LocalPart): string {
    return item.id;
  },
};
