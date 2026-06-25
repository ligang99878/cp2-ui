/**
 * UI 工坊 — 通用兜底 Mock
 *
 * 当某个端点没有被任何域 mock 显式处理时，由此模块返回安全的默认响应，
 * 确保页面不报错。
 *
 * - GET 列表端点 → 空分页
 * - GET 详情端点 → 通用对象
 * - POST / PATCH / PUT → success
 * - DELETE → success
 */

import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

function buildResponse(config: InternalAxiosRequestConfig<unknown>, data: unknown, status = 200): AxiosResponse<unknown> {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
    request: {},
  };
}

function emptyPage() {
  return {
    data: [],
    items: [],
    total: 0,
    page: 1,
    pageSize: 50,
    totalPages: 0,
  };
}

function genericDetail(url: string) {
  const idMatch = url.match(/\/([^/]+)$/);
  return {
    id: idMatch?.[1] ?? 'mock-1',
    name: '示例数据',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tenantId: 'tenant-mock-001',
  };
}

/**
 * 处理所有未被域 mock 匹配的端点
 */
export function handleGeneric(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> {
  const method = (config.method || 'get').toLowerCase();

  // Mutation 操作统一返回 success
  if (method === 'post' || method === 'put' || method === 'patch') {
    return buildResponse(config, { success: true, message: '操作成功（UI 工坊模拟）' });
  }

  if (method === 'delete') {
    return buildResponse(config, { success: true, deleted: 1 });
  }

  // GET 请求：根据 URL 特征判断是列表还是详情
  const url = config.url || '';

  // 带路径参数的通常是详情
  const pathSegments = url.split('/').filter(Boolean);
  const lastSegment = pathSegments[pathSegments.length - 1] ?? '';
  const isDetailById = /^[\w-]+$/.test(lastSegment) && pathSegments.length >= 2 && !lastSegment.includes('-') === false;

  // 如果 URL 包含常见列表参数或路径以复数结尾，返回列表
  const listPatterns = [
    /\/[a-z-]+s$/,                    // /orders, /items, /accounts
    /\/[a-z-]+s\?/,                   // /orders?page=1
    /list$/i,
    /tree$/i,
    /statistics$/i,
    /summary$/i,
    /overview$/i,
  ];

  const looksLikeList = listPatterns.some(p => p.test(url)) || config.params?.page !== undefined;

  if (looksLikeList) {
    return buildResponse(config, emptyPage());
  }

  // 默认返回详情对象
  return buildResponse(config, genericDetail(url));
}
