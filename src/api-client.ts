import { createApiClient, useAuthStore } from '@pane/web-core';

import { enableSchedulingMock } from './mocks/scheduling-mock';
import { enableUiWorkshopMock } from './mocks/ui-workshop-mock';

/** 从 Zustand 内存读取 token，避免 localStorage persist 异步写入竞态 */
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

/** Shared 401 handler: store reason for login page display, then clear auth */
function handleUnauthorized(_reason?: string) {
  useAuthStore.getState().logout();
}

export const authApiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

export const apiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

// 开发环境启用排程模块 mock
enableSchedulingMock(apiClient);

/** MDM API Client (主数据管理系统) */
export const mdmClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

/** T-MDM API Client (合作伙伴主数据) */
export const tmdmClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

/** Workflow API Client (审批工作流) */
export const workflowClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

/** OMS API Client (销售管理) */
export const omsClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

// UI 工坊 mock 拦截器：当路径为 /ui-workshop/* 时拦截所有 API 调用并返回 mock 数据
enableUiWorkshopMock(apiClient);
enableUiWorkshopMock(authApiClient);
enableUiWorkshopMock(mdmClient);
enableUiWorkshopMock(tmdmClient);
enableUiWorkshopMock(workflowClient);
enableUiWorkshopMock(omsClient);
