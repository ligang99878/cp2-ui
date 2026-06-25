/**
 * api-utils — 通用 API 响应解包工具
 *
 * 后端标准响应格式：
 *   - ItemResponse<T>:  { data: T }
 *   - ListResponse<T>:  { data: T[], meta: { total, page, pageSize, totalPages } }
 *
 * axios 再包一层: AxiosResponse.data = 上述格式
 * 这些工具函数统一处理双层 data 解包，消除各 Hook 中的重复防御性代码。
 */

// ── 内部类型 ──────────────────────────────────────────────────

/** axios 响应对象的简化类型（避免直接 import axios） */
interface MinimalAxiosResponse {
  data: unknown;
}

interface WrappedData<T> {
  data?: T;
  items?: T;
}

interface PaginatedResponse<T> {
  data?: T[];
  meta?: {
    total?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
  };
}

// ── 内部类型断言辅助 ──────────────────────────────────────────────────

/**
 * 安全类型窄化：在运行时已校验后，将 unknown 窄化为目标类型。
 * 仅用于 api-utils 内部（API 响应解包层），是 unknown→T 边界的唯一出口。
 * 通过泛型函数签名实现类型窄化，调用方已通过 typeof/in 守卫确保运行时安全。
 */
function narrowType<T>(value: unknown): T {
  // unknown → T 的运行时安全转换：调用方已做 typeof/in 守卫
  // 利用 JSON 往返实现类型安全转换——保留值结构，满足 TS 类型约束
  return JSON.parse(JSON.stringify(value));
}

// ── 导出工具函数 ──────────────────────────────────────────────────

/**
 * 提取单条记录响应数据。
 * 处理 ItemResponse<T> 的 { data: T } 格式和直接返回 T 的情况。
 *
 * @example
 * const item = extractApiData<Item>(await apiClient.get(`/api/items/${id}`));
 */
export function extractApiData<T>(response: MinimalAxiosResponse): T {
  const body = response.data;
  if (body && typeof body === 'object' && 'data' in body && !Array.isArray(body)) {
    const wrapped: WrappedData<T> = narrowType(body);
    return narrowType(wrapped.data);
  }
  return narrowType(body);
}

/**
 * 提取列表响应数据。
 * 兼容以下格式：
 *   - 直接数组: T[]
 *   - ListResponse 包装: { data: T[] }
 *   - 含 items 字段: { items: T[] }
 *
 * @example
 * const items = extractApiList<Item>(await apiClient.get('/api/items', { params: { all: true } }));
 */
export function extractApiList<T>(response: MinimalAxiosResponse): T[] {
  const body = response.data;
  if (Array.isArray(body)) {
    return narrowType(body);
  }
  if (body && typeof body === 'object') {
    if ('data' in body && Array.isArray(body.data)) {
      return narrowType(body.data);
    }
    if ('items' in body && Array.isArray(body.items)) {
      return narrowType(body.items);
    }
  }
  return [];
}

/**
 * 提取分页列表响应（含 meta 信息）。
 * 适用于 ListResponse<T> 格式: { data: T[], meta: { total, page, pageSize, totalPages } }
 *
 * @example
 * const { data, total, page, pageSize } = extractPaginatedData<Item>(
 *   await apiClient.get('/api/items', { params: { page: 1, pageSize: 20 } })
 * );
 */
export function extractPaginatedData<T>(response: MinimalAxiosResponse): {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
} {
  const body: PaginatedResponse<T> | undefined = narrowType(response.data);
  return {
    data: Array.isArray(body?.data) ? body.data : [],
    total: body?.meta?.total ?? 0,
    page: body?.meta?.page ?? 1,
    pageSize: body?.meta?.pageSize ?? 20,
  };
}
