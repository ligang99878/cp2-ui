/**
 * Lifecycle API Client（生命周期 API 客户端）
 *
 * 与 workflowClient 等域客户端保持同构：复用 `@pane/web-core` 的
 * createApiClient（创建 API 客户端工厂） + Zustand 鉴权 token（令牌）配置。
 *
 * 直接通过同源 `/mdm/lifecycle` 访问后端 Lifecycle Controller，
 * 不再依赖 Next.js rewrites（重写代理）。
 *
 * 注：本文件用于满足 ESLint 规则 `@mdm/no-raw-api-path`（禁止裸 fetch + 硬编码 /api 路径）。
 */

import { createApiClient, useAuthStore } from '@pane/web-core';

/** 从 Zustand 内存读取 token，避免 localStorage（本地存储） persist 异步写入竞态 */
const zustandTokenConfig = {
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokensRefreshed: (accessToken: string, refreshToken?: string) => {
    useAuthStore.setState({ accessToken, refreshToken: refreshToken ?? null });
  },
  /**
   * 租户 ID 读取优先级：
   * 1. activeTenantId — 平台用户显式选定的租户
   * 2. user.tenantId  — 普通租户用户 JWT 中携带的租户 ID
   */
  getTenantId: () => {
    const state = useAuthStore.getState();
    return state.activeTenantId ?? state.user?.tenantId ?? null;
  },
};

/** 401 共享处理：清除鉴权状态（authentication state） */
function handleUnauthorized() {
  useAuthStore.getState().logout();
}

/** Lifecycle API Client（生命周期 SDK 前端调用通道） */
export const lifecycleClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm/lifecycle',
  onUnauthorized: handleUnauthorized,
});

/** Lifecycle 路径段常量（避免硬编码） */
export const LIFECYCLE_API = {
  /** 生成实体路径：/{entityType}/{entityId} */
  entity: (entityType: string, entityId: string) => `/${entityType}/${entityId}`,
} as const;
