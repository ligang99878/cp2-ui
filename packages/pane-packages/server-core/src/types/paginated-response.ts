/**
 * 平台标准分页响应格式。
 *
 * 所有分页列表接口必须返回此格式。
 * 参见规则：mandatory/crosscutting/rest-api-design.md §2.5
 */
export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginatedResponse<T = unknown> {
  data: T[];
  meta: PaginationMeta;
}
