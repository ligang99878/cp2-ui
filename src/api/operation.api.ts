/**
 * Operation API - 工序前端 API 层
 */

import { apiClient } from '@/api-client';

const BASE = '/api/operations';

export const operationApi = {
  /** 列表查询（支持关键字搜索 + 工序类型过滤） */
  list: (params?: { keyword?: string; operationTypeId?: string; all?: boolean; pageSize?: number }) =>
    apiClient.get(BASE, { params: { ...params, all: params?.all ?? true } }),

  /** 获取单个工序详情 */
  getById: (id: string) =>
    apiClient.get(`${BASE}/${id}`),
};

/** 工序类型 API */
const OP_TYPE_BASE = '/api/operation-types';

export const operationTypeApi = {
  /** 列表查询 */
  list: (params?: { keyword?: string; all?: boolean }) =>
    apiClient.get(OP_TYPE_BASE, { params: { ...params, all: params?.all ?? true } }),
};
