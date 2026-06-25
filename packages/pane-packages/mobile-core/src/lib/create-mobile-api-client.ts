import Taro from '@tarojs/taro';
import { isTokenExpiringSoon } from './jwt-decode';

export interface CreateMobileApiClientOptions {
  baseURL: string;
  /** Storage key for auth state. Default: 'auth-storage' */
  storageKey?: string;
  /** Called on 401 response. Typically redirects to login. */
  onUnauthorized?: () => void;
  /** Base URL for token refresh requests. Defaults to baseURL. */
  refreshBaseURL?: string;
  /** Seconds before JWT expiration to trigger proactive refresh. Default: 300. */
  refreshThresholdSeconds?: number;
  /** Custom access-token reader — prioritized over storage. */
  getAccessToken?: () => string | null;
  /** Custom refresh-token reader — prioritized over storage. */
  getRefreshToken?: () => string | null;
  /** Called when tokens are refreshed so the caller can keep in-memory state in sync. */
  onTokensRefreshed?: (accessToken: string, refreshToken?: string) => void;
  /** Custom tenant ID reader — prioritized over storage user.tenantId. */
  getTenantId?: () => string | null;
}

export interface MobileApiClientResponse<T = unknown> {
  data: T;
  statusCode: number;
  header: Record<string, string>;
}

export interface MobileApiClient {
  get<T = unknown>(url: string, params?: Record<string, unknown>): Promise<T>;
  post<T = unknown>(url: string, data?: unknown): Promise<T>;
  put<T = unknown>(url: string, data?: unknown): Promise<T>;
  delete<T = unknown>(url: string, params?: Record<string, unknown>): Promise<T>;
}

/** Read a string from Taro storage. */
function storageGet(key: string): string | null {
  const value = Taro.getStorageSync(key);
  return value || null;
}

/** Write a string to Taro storage. */
function storageSet(key: string, value: string): void {
  Taro.setStorageSync(key, value);
}

/** Remove a key from Taro storage. */
function storageRemove(key: string): void {
  Taro.removeStorageSync(key);
}

export function createMobileApiClient(options: CreateMobileApiClientOptions): MobileApiClient {
  const {
    storageKey = 'auth-storage',
    refreshThresholdSeconds = 300,
  } = options;

  /** Read the access token — prioritizes memory callback over storage. */
  function getStoredToken(): string | null {
    const memoryToken = options.getAccessToken?.();
    if (memoryToken) return memoryToken;
    try {
      const stored = storageGet(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.accessToken ?? null;
    } catch {
      return null;
    }
  }

  /** Read the refresh token — prioritizes memory callback over storage. */
  function getStoredRefreshToken(): string | null {
    const memoryRefreshToken = options.getRefreshToken?.();
    if (memoryRefreshToken) return memoryRefreshToken;
    try {
      const stored = storageGet(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.refreshToken ?? null;
    } catch {
      return null;
    }
  }

  /** Persist the refreshed auth data — syncs memory callback first, then storage. */
  function updateStoredAuth(accessToken: string, refreshToken: string | undefined, user: unknown): void {
    options.onTokensRefreshed?.(accessToken, refreshToken);
    try {
      const stored = storageGet(storageKey);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      parsed.state.accessToken = accessToken;
      if (refreshToken) {
        parsed.state.refreshToken = refreshToken;
      }
      parsed.state.user = user;
      storageSet(storageKey, JSON.stringify(parsed));
    } catch {
      // ignore
    }
  }

  /** Attempt to refresh using opaque refresh token. Returns the new access token or null on failure. */
  async function doRefresh(refreshToken: string): Promise<string | null> {
    try {
      const response = await Taro.request({
        url: `${options.refreshBaseURL ?? options.baseURL}/auth/refresh`,
        method: 'POST',
        data: { refreshToken },
        header: { 'Content-Type': 'application/json' },
      });
      const d = response.data as Record<string, unknown>;
      const data = (d?.data ?? d) as Record<string, unknown> | null;
      if (data?.accessToken) {
        updateStoredAuth(data.accessToken as string, data.refreshToken as string | undefined, data.user);
        return data.accessToken as string;
      }
    } catch {
      // refresh failed
    }
    return null;
  }

  /** Read the current tenant ID. Prioritizes getTenantId callback over storage. */
  function getStoredTenantId(): string | null {
    const callbackTenantId = options.getTenantId?.();
    if (callbackTenantId) return callbackTenantId;
    try {
      const stored = storageGet(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.user?.tenantId ?? null;
    } catch {
      return null;
    }
  }

  /** Per-client singleton to prevent concurrent refresh calls. */
  let refreshPromise: Promise<string | null> | null = null;

  function ensureRefresh(): Promise<string | null> {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) return Promise.resolve(null);
    if (!refreshPromise) {
      refreshPromise = doRefresh(refreshToken).finally(() => {
        refreshPromise = null;
      });
    }
    return refreshPromise;
  }

  /** Build request headers with token and tenant info. */
  async function buildHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    let token = getStoredToken();
    if (token && refreshThresholdSeconds > 0 && isTokenExpiringSoon(token, refreshThresholdSeconds)) {
      const newToken = await ensureRefresh();
      if (newToken) token = newToken;
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const tenantId = getStoredTenantId();
    if (tenantId) {
      headers['X-Tenant-Id'] = tenantId;
    }

    return headers;
  }

  /** Unwrap backend TransformInterceptor response format { success, data, timestamp }. */
  function unwrapResponse<T>(responseData: unknown): T {
    if (
      responseData &&
      typeof responseData === 'object' &&
      !Array.isArray(responseData) &&
      'success' in responseData &&
      'data' in responseData
    ) {
      return (responseData as { data: T }).data;
    }
    return responseData as T;
  }

  /** Handle 401 — try refresh, then onUnauthorized. */
  async function handle401(retried = false): Promise<string | null> {
    if (retried) {
      storageRemove(storageKey);
      options.onUnauthorized?.();
      return null;
    }
    const newToken = await ensureRefresh();
    if (!newToken) {
      storageRemove(storageKey);
      options.onUnauthorized?.();
    }
    return newToken;
  }

  /** Core request method. */
  async function request<T = unknown>(
    method: keyof Taro.request.Method,
    url: string,
    data?: unknown,
    params?: Record<string, unknown>,
  ): Promise<T> {
    const headers = await buildHeaders();
    const fullUrl = url.startsWith('http') ? url : `${options.baseURL}${url}`;

    let retried = false;

    const doRequest = async (): Promise<T> => {
      const response = await Taro.request({
        url: fullUrl,
        method,
        data: method === 'GET' ? params : data,
        header: headers,
      });

      if (response.statusCode === 401) {
        const newToken = await handle401(retried);
        if (newToken && !retried) {
          retried = true;
          headers['Authorization'] = `Bearer ${newToken}`;
          return doRequest();
        }
        throw Object.assign(new Error('Unauthorized'), {
          code: 'UNAUTHORIZED',
          status: 401,
          isNetworkError: false,
        });
      }

      if (response.statusCode >= 400) {
        const responseData = response.data as
          | { error?: { code?: string; message?: string; details?: unknown } }
          | undefined;
        const backendError = responseData?.error;
        const structuredError = Object.assign(
          new Error(backendError?.message || `Request failed with status ${response.statusCode}`),
          {
            code: backendError?.code || 'REQUEST_ERROR',
            status: response.statusCode,
            data: response.data,
            isNetworkError: false,
          },
        );
        throw structuredError;
      }

      return unwrapResponse<T>(response.data);
    };

    return doRequest();
  }

  return {
    get: <T = unknown>(url: string, params?: Record<string, unknown>) =>
      request<T>('GET', url, undefined, params),
    post: <T = unknown>(url: string, data?: unknown) =>
      request<T>('POST', url, data),
    put: <T = unknown>(url: string, data?: unknown) =>
      request<T>('PUT', url, data),
    delete: <T = unknown>(url: string, params?: Record<string, unknown>) =>
      request<T>('DELETE', url, undefined, params),
  };
}
