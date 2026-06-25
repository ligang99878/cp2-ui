/**
 * Item Category API — 物料分类前端 API 层
 *
 * 后端端点：GET /api/item-categories
 * 响应格式：{ data: ItemCategory[], meta: { total, page, pageSize, totalPages } }
 */

import { apiClient } from '@/api-client';

const BASE = '/api/item-categories';

export const itemCategoryApi = {
  /** 列表查询（支持 all=true 全量、keyword 搜索、parentId 过滤） */
  list: (params?: {
    keyword?: string;
    parentId?: string;
    all?: boolean;
    pageSize?: number;
    page?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) =>
    apiClient.get(BASE, { params: { ...params, all: params?.all ?? true } }),

  /** 树结构（扁平列表，客户端自行组装） */
  tree: () =>
    apiClient.get(`${BASE}/tree`),

  /** 获取单个分类详情 */
  getById: (id: string) =>
    apiClient.get(`${BASE}/${id}`),
};
