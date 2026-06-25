/**
 * Response Types — 统一响应契约。
 *
 * 所有域 API 的 HTTP 响应必须遵循此格式。
 * 前端只需一套解析逻辑适配所有域。
 */

/** 分页列表响应 */
export interface ListResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

/** 单体响应 */
export interface ItemResponse<T> {
  data: T;
}

/** 批量操作响应 */
export interface BatchResponse {
  data: {
    success: number;
    failed: number;
    errors?: { id: string; message: string }[];
  };
}

/** 构造分页 meta */
export function buildPaginationMeta(
  total: number,
  page: number,
  pageSize: number,
): ListResponse<never>['meta'] {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
