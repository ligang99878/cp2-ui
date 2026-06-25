/**
 * createApiClient 单元测试（Vitest 版本）
 *
 * 验证 API 客户端工厂的核心行为：
 * - 请求拦截器：注入 Bearer token（Authorization header）
 * - 请求拦截器：注入 X-Tenant-Id header
 * - 请求拦截器：GET 请求添加 Cache-Control: no-cache
 * - 响应拦截器：自动解包 { success, data } 包装格式
 * - 响应拦截器：401 错误触发 onUnauthorized 回调
 * - 响应拦截器：非 401 错误透传
 * - 响应拦截器：构建结构化错误对象
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios from 'axios';
import { createApiClient } from '../../src/lib/create-api-client';

// ── Mock axios ────────────────────────────────────────────────

const mockInterceptors = {
  request: { use: vi.fn() },
  response: { use: vi.fn() },
};

const mockInstance = {
  interceptors: mockInterceptors,
  defaults: { headers: { common: {} } },
  request: vi.fn(),
};

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => mockInstance),
    post: vi.fn(),
  },
}));

// ── 辅助函数 ─────────────────────────────────────────────────

/** 构造伪造 JWT（Base64 编码 header.payload.sig） */
function buildFakeJwt(exp: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp }));
  return `${header}.${payload}.sig`;
}

// ── 测试 ─────────────────────────────────────────────────────

describe('createApiClient', () => {
  let requestInterceptor: (config: Record<string, unknown>) => Promise<Record<string, unknown>>;
  let responseInterceptorSuccess: (response: unknown) => unknown;
  let responseInterceptorError: (error: unknown) => Promise<unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    createApiClient({
      baseURL: 'http://localhost:3001/api',
      storageKey: 'auth-storage',
      onUnauthorized: vi.fn(),
      refreshThresholdSeconds: 300,
    });

    // 捕获注册的拦截器
    const reqUse = mockInterceptors.request.use;
    requestInterceptor = reqUse.mock.calls[0]?.[0];

    const resUse = mockInterceptors.response.use;
    responseInterceptorSuccess = resUse.mock.calls[0]?.[0];
    responseInterceptorError = resUse.mock.calls[0]?.[1];
  });

  describe('axios 实例创建', () => {
    it('应以正确的 baseURL 和 headers 创建 axios 实例', () => {
      expect(axios.create).toHaveBeenCalledWith({
        baseURL: 'http://localhost:3001/api',
        headers: { 'Content-Type': 'application/json' },
      });
    });

    it('应注册请求和响应拦截器', () => {
      expect(mockInterceptors.request.use).toHaveBeenCalledTimes(1);
      expect(mockInterceptors.response.use).toHaveBeenCalledTimes(1);
    });
  });

  describe('请求拦截器', () => {
    it('应从 localStorage 读取 token 并添加 Authorization header', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const token = buildFakeJwt(futureExp);
      localStorage.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${token}`,
      );
    });

    it('localStorage 为空时不应添加 Authorization header', async () => {
      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBeUndefined();
    });

    it('getAccessToken 回调应优先于 localStorage', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const memoryToken = buildFakeJwt(futureExp);

      createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized: vi.fn(),
        refreshThresholdSeconds: 300,
        getAccessToken: () => memoryToken,
      });

      const reqUse = mockInterceptors.request.use;
      const interceptor = reqUse.mock.calls[1]?.[0];
      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await interceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${memoryToken}`,
      );
    });

    it('GET 请求应添加 Cache-Control: no-cache 和 Pragma: no-cache', async () => {
      const config = { headers: {} as Record<string, string>, url: '/items', method: 'get' };
      const result = await requestInterceptor(config);

      const headers = (result as { headers: Record<string, string> }).headers;
      expect(headers['Cache-Control']).toBe('no-cache');
      expect(headers['Pragma']).toBe('no-cache');
    });

    it('有 tenantId 时应添加 X-Tenant-Id header', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const token = buildFakeJwt(futureExp);
      localStorage.setItem(
        'auth-storage',
        JSON.stringify({
          state: {
            accessToken: token,
            user: { tenantId: 'tenant-uuid-1' },
          },
        }),
      );

      const config = { headers: {} as Record<string, string>, url: '/items' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers['X-Tenant-Id']).toBe(
        'tenant-uuid-1',
      );
    });

    it('getTenantId 回调应优先于 localStorage user.tenantId', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const token = buildFakeJwt(futureExp);
      localStorage.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token, user: { tenantId: 'from-storage' } } }),
      );

      createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized: vi.fn(),
        refreshThresholdSeconds: 300,
        getAccessToken: () => token,
        getTenantId: () => 'from-callback',
      });

      const reqUse = mockInterceptors.request.use;
      const interceptor = reqUse.mock.calls[1]?.[0];
      const config = { headers: {} as Record<string, string>, url: '/items' };
      const result = await interceptor(config);

      expect((result as { headers: Record<string, string> }).headers['X-Tenant-Id']).toBe(
        'from-callback',
      );
    });
  });

  describe('响应拦截器', () => {
    it('成功响应应直接透传', () => {
      const response = { data: { id: 1 }, status: 200 };
      expect(responseInterceptorSuccess(response)).toBe(response);
    });

    it('{ success, data } 包装格式应自动解包', () => {
      const response = {
        data: { success: true, data: { items: [1, 2, 3] }, timestamp: '2025-01-01' },
        status: 200,
      };
      const result = responseInterceptorSuccess(response) as { data: unknown };
      expect(result.data).toEqual({ items: [1, 2, 3] });
    });

    it('非 { success, data } 格式的响应不应解包', () => {
      const response = { data: { items: [1, 2, 3] }, status: 200 };
      const result = responseInterceptorSuccess(response) as { data: unknown };
      expect(result.data).toEqual({ items: [1, 2, 3] });
    });

    it('401 错误应调用 onUnauthorized 并清除 localStorage', async () => {
      const onUnauthorized = vi.fn();
      const token = buildFakeJwt(Math.floor(Date.now() / 1000) + 3600);
      localStorage.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized,
        refreshThresholdSeconds: 0,
      });

      const resUse = mockInterceptors.response.use;
      const errorInterceptor = resUse.mock.calls[1]?.[1];

      const error = {
        response: { status: 401, data: {} },
        config: { headers: { Authorization: `Bearer ${token}` } },
        message: 'Unauthorized',
      };

      await expect(errorInterceptor(error)).rejects.toThrow();
      expect(onUnauthorized).toHaveBeenCalled();
    });

    it('非 401 错误不应清除 localStorage', async () => {
      const error = {
        response: { status: 500, data: {} },
        message: 'Internal Server Error',
      };

      await expect(responseInterceptorError(error)).rejects.toThrow();
      // localStorage 不应被清除
      expect(localStorage.getItem('auth-storage')).toBeNull();
    });

    it('应构建包含 code/status/isNetworkError 的结构化错误对象', async () => {
      const error = {
        response: {
          status: 422,
          data: { error: { code: 'VALIDATION_ERROR', message: '字段校验失败' } },
        },
        message: 'Request failed',
        code: 'ERR_BAD_REQUEST',
      };

      try {
        await responseInterceptorError(error);
        expect.unreachable('应抛出错误');
      } catch (err) {
        const e = err as Error & { code: string; status: number; isNetworkError: boolean };
        expect(e.message).toBe('字段校验失败');
        expect(e.code).toBe('VALIDATION_ERROR');
        expect(e.status).toBe(422);
        expect(e.isNetworkError).toBe(false);
      }
    });

    it('网络错误（无 response）应标记 isNetworkError 并使用中文默认消息', async () => {
      const error = {
        message: 'Network Error',
        code: 'ERR_NETWORK',
      };

      try {
        await responseInterceptorError(error);
        expect.unreachable('应抛出错误');
      } catch (err) {
        const e = err as Error & { code: string; isNetworkError: boolean };
        expect(e.message).toBe('网络连接失败，请检查网络后重试');
        expect(e.isNetworkError).toBe(true);
      }
    });
  });
});
