/**
 * UI 工坊 — Auth 端点 Mock
 *
 * 拦截 /auth/login、/auth/refresh、/auth/me 等认证端点，
 * 使 UI 工坊在无需后端的情况下完成登录流程。
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, getUrl, getMethod } from './mock-helpers';

const MOCK_USER = {
  id: 'workshop-user',
  username: 'workshop',
  realName: 'UI 工坊用户',
  tenantId: 'tenant-mock-001',
  roles: [
    { id: 'role-workshop', code: 'workshop_admin', scope: 'tenant', name: '工坊管理员' },
    { id: 'role-platform', code: 'platform_admin', scope: 'platform', name: '平台管理员' },
  ],
  menuPerms: {} as Record<string, unknown>,
};

const MOCK_TOKEN = 'workshop-mock-token-' + Date.now();
const MOCK_REFRESH = 'workshop-mock-refresh-' + Date.now();

export function handleAuth(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);
  const method = getMethod(config);

  if (!url.includes('/auth/')) return undefined;

  // 处理 /mdm/auth/* 前缀
  const authUrl = url.replace(/^\/mdm/, '') || url;

  // POST /auth/login
  if (authUrl.includes('/auth/login') && method === 'post') {
    return buildMockResponse(config, {
      type: 'authenticated',
      accessToken: MOCK_TOKEN,
      refreshToken: MOCK_REFRESH,
      user: MOCK_USER,
    });
  }

  // POST /auth/refresh
  if (authUrl.includes('/auth/refresh') && method === 'post') {
    return buildMockResponse(config, {
      accessToken: 'workshop-refreshed-' + Date.now(),
      refreshToken: 'workshop-refreshed-r-' + Date.now(),
    });
  }

  // POST /auth/logout
  if (authUrl.includes('/auth/logout') && method === 'post') {
    return buildMockResponse(config, { success: true });
  }

  // GET /auth/me
  if (authUrl.includes('/auth/me') && method === 'get') {
    return buildMockResponse(config, MOCK_USER);
  }

  // POST /auth/select-identity (多租户选择)
  if (authUrl.includes('/auth/select-identity') && method === 'post') {
    return buildMockResponse(config, {
      type: 'authenticated',
      accessToken: MOCK_TOKEN,
      refreshToken: MOCK_REFRESH,
      user: MOCK_USER,
    });
  }

  // GET /auth/jwks (JWT public key set — 返回空集合)
  if (authUrl.includes('/auth/jwks')) {
    return buildMockResponse(config, { keys: [] });
  }

  // 兜底：其他 auth 端点
  return buildMockResponse(config, { success: true });
}
