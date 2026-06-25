/**
 * UI 工坊 — 共享 Mock 工具函数
 */

import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

export function buildMockResponse(
  config: InternalAxiosRequestConfig<unknown>,
  data: unknown,
  status = 200,
): AxiosResponse<unknown> {
  return {
    data,
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: {},
    config,
    request: {},
  };
}

export function paginate<T>(
  items: T[],
  params?: Record<string, unknown>,
): { data: T[]; items: T[]; total: number; page: number; pageSize: number; totalPages: number } {
  const page = Number(params?.page) || 1;
  const pageSize = Number(params?.pageSize) || 50;
  const start = (page - 1) * pageSize;
  const sliced = items.slice(start, start + pageSize);
  return {
    data: sliced,
    items: sliced,
    total: items.length,
    page,
    pageSize,
    totalPages: Math.ceil(items.length / pageSize),
  };
}

export function normalizeUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const u = new URL(url);
      return u.pathname;
    } catch {
      return url;
    }
  }
  if (!url.startsWith('/')) return `/${url}`;
  return url;
}

export function getUrl(config: InternalAxiosRequestConfig<unknown>): string {
  return normalizeUrl(config.url || '');
}

export function getMethod(config: InternalAxiosRequestConfig<unknown>): string {
  return (config.method || 'get').toLowerCase();
}

export function isMutation(config: InternalAxiosRequestConfig<unknown>): boolean {
  const m = getMethod(config);
  return m === 'post' || m === 'put' || m === 'patch' || m === 'delete';
}

export function mutationSuccess(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> {
  return buildMockResponse(config, { success: true, message: '操作成功（UI 工坊模拟）' });
}

const now = new Date();
export const fmtDate = (d: Date = now) => d.toISOString().split('T')[0];
export const fmtDatetime = (d: Date = now) => d.toISOString();
export const addDays = (d: Date, days: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
};
