import axios, { type AxiosError, type AxiosInstance } from 'axios';

// 扩展 AxiosRequestConfig，取 _retried 标记避免 401 刷新 token 后重复重试
declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retried?: boolean;
  }
}

export interface CreateApiClientOptions {
  baseURL: string;
  /** localStorage key for auth state. Default: 'auth-storage' */
  storageKey?: string;
  /** Called on 401 response. Typically redirects to login. reason: 'TOKEN_REVOKED' | 'SESSION_EXPIRED' */
  onUnauthorized?: (reason?: string) => void;
  /** Base URL for token refresh requests. Defaults to baseURL. Useful when auth is handled by a different service (e.g. IAM). */
  refreshBaseURL?: string;
  /** Seconds before JWT expiration to trigger proactive refresh. Default: 0 (disabled). */
  refreshThresholdSeconds?: number;
  /**
   * Custom access-token reader — prioritized over localStorage.
   * Use to avoid localStorage race conditions (e.g. Zustand persist writes asynchronously,
   * but in-memory state is always synchronous and up-to-date).
   */
  getAccessToken?: () => string | null;
  /**
   * Custom refresh-token reader — prioritized over localStorage.
   * Same rationale as getAccessToken.
   */
  getRefreshToken?: () => string | null;
  /**
   * Called when tokens are refreshed so the caller can keep in-memory state in sync.
   * Without this, a memory-first reader (getAccessToken) would keep returning stale tokens
   * after a successful refresh that only updates localStorage.
   */
  onTokensRefreshed?: (accessToken: string, refreshToken?: string) => void;
  /**
   * Custom tenant ID reader — prioritized over localStorage user.tenantId.
   * Use to support platform users who explicitly select a tenant to operate on
   * (activeTenantId in auth store takes precedence over user.tenantId from JWT).
   */
  getTenantId?: () => string | null;
}

export function createApiClient(options: CreateApiClientOptions): AxiosInstance {
  const {
    baseURL,
    storageKey = 'auth-storage',
    refreshThresholdSeconds = 300,
  } = options;

  const client = axios.create({
    baseURL,
    headers: { 'Content-Type': 'application/json' },
  });

  /** Read the access token — prioritizes memory callback over localStorage. */
  function getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    // 优先从回调读取（如 Zustand 内存状态，同步且永远最新）
    const memoryToken = options.getAccessToken?.();
    if (memoryToken) return memoryToken;
    try {
      const stored = localStorage.getItem(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.accessToken ?? null;
    } catch (_e) {
      return null;
    }
  }

  /** Read the refresh token — prioritizes memory callback over localStorage. */
  function getStoredRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    // 优先从回调读取（如 Zustand 内存状态）
    const memoryRefreshToken = options.getRefreshToken?.();
    if (memoryRefreshToken) return memoryRefreshToken;
    try {
      const stored = localStorage.getItem(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.refreshToken ?? null;
    } catch (_e) {
      return null;
    }
  }

  /** Persist the refreshed auth data — syncs memory callback first, then localStorage. */
  function updateStoredAuth(accessToken: string, refreshToken: string | undefined, user: unknown): void {
    if (typeof window === 'undefined') return;
    // 同步内存状态（如 Zustand），避免后续请求读到过期 token
    options.onTokensRefreshed?.(accessToken, refreshToken);
    try {
      const stored = localStorage.getItem(storageKey);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      parsed.state.accessToken = accessToken;
      if (refreshToken) {
        parsed.state.refreshToken = refreshToken;
      }
      parsed.state.user = user;
      localStorage.setItem(storageKey, JSON.stringify(parsed));
    } catch (_e) {
      // ignore
    }
  }

  /** Attempt to refresh using opaque refresh token. Returns the new access token or null on failure. */
  async function doRefresh(refreshToken: string): Promise<string | null> {
    try {
      const response = await axios.post(
        `${options.refreshBaseURL ?? baseURL}/auth/refresh`,
        { refreshToken },
      );
      const data = response.data?.data ?? response.data;
      if (data?.accessToken) {
        updateStoredAuth(data.accessToken, data.refreshToken, data.user);
        return data.accessToken as string;
      }
    } catch (_e) {
      // refresh failed
    }
    return null;
  }

  /** Read the current tenant ID. Prioritizes getTenantId callback over localStorage. */
  function getStoredTenantId(): string | null {
    if (typeof window === 'undefined') return null;
    // 优先从回调读取（如 activeTenantId，支持平台用户操作租户数据的场景）
    const callbackTenantId = options.getTenantId?.();
    if (callbackTenantId) return callbackTenantId;
    try {
      const stored = localStorage.getItem(storageKey);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.state?.user?.tenantId ?? null;
    } catch (_e) {
      return null;
    }
  }

  /** Decode JWT payload and return `exp` (epoch seconds), or null. */
  function getTokenExp(token: string): number | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = JSON.parse(atob(parts[1]!));
      return typeof payload.exp === 'number' ? payload.exp : null;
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

  client.interceptors.request.use(async (config) => {
    let token = getStoredToken();
    if (token) {
      // Proactive refresh: when token is about to expire, refresh before sending
      const isRefreshUrl =
        config.url === '/auth/refresh' || config.url?.endsWith('/auth/refresh');

      if (refreshThresholdSeconds > 0 && !isRefreshUrl) {
        const exp = getTokenExp(token);
        if (exp !== null) {
          const now = Math.floor(Date.now() / 1000);
          if (exp - now < refreshThresholdSeconds) {
            const newToken = await ensureRefresh();
            if (newToken) {
              token = newToken;
            }
          }
        }
      }

      config.headers.Authorization = `Bearer ${token}`;
    }
    const tenantId = getStoredTenantId();
    if (tenantId) {
      config.headers['X-Tenant-Id'] = tenantId;
    }
    // Prevent browser HTTP cache from serving stale API responses.
    // React Query manages caching at the application layer (staleTime/gcTime).
    if (config.method?.toLowerCase() === 'get') {
      config.headers['Cache-Control'] = 'no-cache';
      config.headers['Pragma'] = 'no-cache';
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => {
      const d = response.data;
      // 检测后端 TransformInterceptor 统一包装格式 { success, data, timestamp }
      // 自动解包，让业务代码直接拿到 data 部分
      if (
        d &&
        typeof d === 'object' &&
        !Array.isArray(d) &&
        'success' in d &&
        'data' in d
      ) {
        response.data = d.data;
      }
      return response;
    },
    async (error: AxiosError) => {
      // 401 → 仅对已认证请求尝试刷新 token；未携带 Authorization 的请求（如登录）
      // 收到 401 只意味着"凭据错误"，不应触发 token 刷新和注销流程
      if (error.response?.status === 401 && typeof window !== 'undefined') {
        const hadAuth = !!error.config?.headers?.Authorization;

        if (hadAuth) {
          const isRetry = error.config?._retried;

          if (!isRetry) {
            if (error.config) {
              const newToken = await ensureRefresh();
              if (newToken) {
                error.config._retried = true;
                error.config.headers.Authorization = `Bearer ${newToken}`;
                return client.request(error.config);
              }
            }
          }

          // 刷新失败或已经重试过 → 仅在配置了 onUnauthorized 时清除 token + 回调
          // 未配置 onUnauthorized 的 client（如 BI）401 仅透传错误，不影响全局会话
          if (options.onUnauthorized) {
            localStorage.removeItem(storageKey);
            // Extract reason from 401 response (e.g. 'Token has been revoked')
            const errData = error.response?.data as { message?: string } | undefined;
            const reason = errData?.message?.includes('revoked') ? 'TOKEN_REVOKED' : 'SESSION_EXPIRED';
            options.onUnauthorized(reason);
          }
        }
      }

      // 构建结构化错误对象（仍是 Error 实例，兼容 React Query 类型检查）
      // 从后端 R03 格式 { error: { code, message, details? } } 提取语义信息
      const responseData = error.response?.data as
        | { error?: { code?: string; message?: string; details?: unknown } }
        | undefined;
      const backendError = responseData?.error;
      
      // 确保错误消息始终有意义，避免空错误对象
      // 优先级：后端消息 > Axios 原生消息 > 根据是否有 response 判断错误类型
      let errorMessage: string;
      if (backendError?.message) {
        errorMessage = backendError.message;
      } else if (error.message && error.message !== 'Network Error') {
        errorMessage = error.message;
      } else if (!error.response) {
        // 无 response = 网络层错误（CORS、超时、断网）
        errorMessage = '网络连接失败，请检查网络后重试';
      } else {
        // 有 response 但无消息 = 未知服务器错误
        errorMessage = '服务器返回未知错误';
      }
      
      const structuredError = new Error(errorMessage) as Error & {
        code: string;
        status?: number;
        data?: unknown;
        isNetworkError: boolean;
      };
      structuredError.code = backendError?.code || error.code || 'UNKNOWN_ERROR';
      structuredError.status = error.response?.status;
      structuredError.data = error.response?.data;
      structuredError.isNetworkError = !error.response; // true = 网络/CORS/超时

      return Promise.reject(structuredError);
    },
  );

  return client;
}

