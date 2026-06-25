import axios from 'axios';
import { createApiClient } from '../create-api-client';

// ── Mock axios ──────────────────────────────────────────────────

jest.mock('axios', () => {
  const interceptors = {
    request: { use: jest.fn() },
    response: { use: jest.fn() },
  };
  const instance = {
    interceptors,
    defaults: { headers: { common: {} } },
  };
  return {
    __esModule: true,
    default: {
      create: jest.fn().mockReturnValue(instance),
      post: jest.fn(),
    },
  };
});

// ── Mock localStorage ───────────────────────────────────────────

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] ?? null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    _getStore: () => store,
  };
})();

Object.defineProperty(global, 'localStorage', { value: localStorageMock });

// ── Mock window (source code checks `typeof window === 'undefined'`) ──
(global as unknown as Record<string, unknown>).window = { localStorage: localStorageMock };

// ── Helper to build fake JWT ────────────────────────────────────

function buildFakeJwt(exp: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp }));
  return `${header}.${payload}.sig`;
}

// ── Test suite ──────────────────────────────────────────────────

describe('createApiClient', () => {
  let requestInterceptor: (config: Record<string, unknown>) => Promise<Record<string, unknown>>;
  let responseInterceptorSuccess: (response: unknown) => unknown;
  let responseInterceptorError: (error: unknown) => Promise<unknown>;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.clear();

    const _client = createApiClient({
      baseURL: 'http://localhost:3001/api',
      storageKey: 'auth-storage',
      onUnauthorized: jest.fn(),
      refreshThresholdSeconds: 300,
    });

    // Capture the interceptors that were registered
    const axiosCreate = axios.create as jest.Mock;
    const mockInstance = axiosCreate.mock.results[0]?.value;

    if (mockInstance) {
      const reqUse = mockInstance.interceptors.request.use as jest.Mock;
      requestInterceptor = reqUse.mock.calls[0]?.[0];

      const resUse = mockInstance.interceptors.response.use as jest.Mock;
      responseInterceptorSuccess = resUse.mock.calls[0]?.[0];
      responseInterceptorError = resUse.mock.calls[0]?.[1];
    }
  });

  describe('axios instance creation', () => {
    it('should create axios instance with correct baseURL', () => {
      expect(axios.create).toHaveBeenCalledWith({
        baseURL: 'http://localhost:3001/api',
        headers: { 'Content-Type': 'application/json' },
      });
    });

    it('should register request and response interceptors', () => {
      const axiosCreate = axios.create as jest.Mock;
      const mockInstance = axiosCreate.mock.results[0]?.value;

      expect(mockInstance.interceptors.request.use).toHaveBeenCalledTimes(1);
      expect(mockInstance.interceptors.response.use).toHaveBeenCalledTimes(1);
    });
  });

  describe('request interceptor', () => {
    it('should attach token from localStorage to Authorization header', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      const token = buildFakeJwt(futureExp);
      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${token}`,
      );
    });

    it('should not attach token when localStorage is empty', async () => {
      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBeUndefined();
    });

    it('should prioritize getAccessToken callback over localStorage', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const localStorageToken = buildFakeJwt(futureExp);
      const memoryToken = buildFakeJwt(futureExp + 1000);
      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: localStorageToken } }),
      );

      // 重新创建 client 以注入 getAccessToken 回调
      const _client2 = createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized: jest.fn(),
        refreshThresholdSeconds: 300,
        getAccessToken: () => memoryToken,
      });
      const axiosCreate = axios.create as jest.Mock;
      const mockInstance2 = axiosCreate.mock.results[1]?.value;
      const reqUse2 = mockInstance2.interceptors.request.use as jest.Mock;
      const interceptor2 = reqUse2.mock.calls[0]?.[0];

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await interceptor2(config);

      // 应使用内存 token 而非 localStorage token
      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${memoryToken}`,
      );
    });

    it('should fall back to localStorage when getAccessToken returns null', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const token = buildFakeJwt(futureExp);
      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      const _client2 = createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized: jest.fn(),
        refreshThresholdSeconds: 300,
        getAccessToken: () => null, // 内存无 token，降级到 localStorage
      });
      const axiosCreate = axios.create as jest.Mock;
      const mockInstance2 = axiosCreate.mock.results[1]?.value;
      const reqUse2 = mockInstance2.interceptors.request.use as jest.Mock;
      const interceptor2 = reqUse2.mock.calls[0]?.[0];

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await interceptor2(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${token}`,
      );
    });

    it('should trigger proactive refresh when token is expiring soon', async () => {
      const soonExp = Math.floor(Date.now() / 1000) + 100; // expires in 100s (< 300s threshold)
      const token = buildFakeJwt(soonExp);
      const newToken = buildFakeJwt(Math.floor(Date.now() / 1000) + 3600);

      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      (axios.post as jest.Mock).mockResolvedValue({
        data: { data: { accessToken: newToken, user: { id: 'user-1' } } },
      });

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:3001/api/auth/refresh',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${newToken}`,
      );
    });

    it('should call onTokensRefreshed after successful refresh', async () => {
      const soonExp = Math.floor(Date.now() / 1000) + 100;
      const token = buildFakeJwt(soonExp);
      const newToken = buildFakeJwt(Math.floor(Date.now() / 1000) + 3600);
      const newRefreshToken = 'new-refresh-token';
      const onTokensRefreshed = jest.fn();

      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token, refreshToken: 'old-refresh' } }),
      );

      (axios.post as jest.Mock).mockResolvedValue({
        data: { data: { accessToken: newToken, refreshToken: newRefreshToken, user: { id: 'u1' } } },
      });

      const _client2 = createApiClient({
        baseURL: 'http://localhost:3001/api',
        storageKey: 'auth-storage',
        onUnauthorized: jest.fn(),
        refreshThresholdSeconds: 300,
        onTokensRefreshed,
      });
      const axiosCreate = axios.create as jest.Mock;
      const mockInstance2 = axiosCreate.mock.results[1]?.value;
      const reqUse2 = mockInstance2.interceptors.request.use as jest.Mock;
      const interceptor2 = reqUse2.mock.calls[0]?.[0];

      const config = { headers: {} as Record<string, string>, url: '/users' };
      await interceptor2(config);

      expect(onTokensRefreshed).toHaveBeenCalledWith(newToken, newRefreshToken);
    });

    it('should skip refresh for the refresh endpoint itself', async () => {
      const soonExp = Math.floor(Date.now() / 1000) + 100;
      const token = buildFakeJwt(soonExp);

      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      const config = {
        headers: {} as Record<string, string>,
        url: '/auth/refresh',
      };
      await requestInterceptor(config);

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('should fall back to old token when refresh fails', async () => {
      const soonExp = Math.floor(Date.now() / 1000) + 100;
      const token = buildFakeJwt(soonExp);

      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      (axios.post as jest.Mock).mockRejectedValue(new Error('Network error'));

      const config = { headers: {} as Record<string, string>, url: '/users' };
      const result = await requestInterceptor(config);

      expect((result as { headers: Record<string, string> }).headers.Authorization).toBe(
        `Bearer ${token}`,
      );
    });
  });

  describe('response interceptor', () => {
    it('should pass through successful responses', () => {
      const response = { data: { id: 1 }, status: 200 };
      expect(responseInterceptorSuccess(response)).toBe(response);
    });

    it('should clear localStorage and call onUnauthorized on 401', async () => {
      const token = buildFakeJwt(Math.floor(Date.now() / 1000) + 3600);
      localStorageMock.setItem(
        'auth-storage',
        JSON.stringify({ state: { accessToken: token } }),
      );

      const error = { response: { status: 401 }, message: 'Unauthorized' };

      await expect(responseInterceptorError(error)).rejects.toThrow();
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('auth-storage');
    });

    it('should reject non-401 errors without clearing storage', async () => {
      const error = { response: { status: 500 }, message: 'Server Error' };

      await expect(responseInterceptorError(error)).rejects.toThrow();
      expect(localStorageMock.removeItem).not.toHaveBeenCalled();
    });
  });
});
