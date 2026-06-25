import { createApiClient, useAuthStore } from '@pane/web-core';

import { enableUiWorkshopMock } from '../../mocks/ui-workshop-mock';

const zustandTokenConfig = {
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokensRefreshed: (accessToken: string, refreshToken?: string) => {
    useAuthStore.setState({ accessToken, refreshToken: refreshToken ?? null });
  },
};

const handleUnauthorized = () => {
  useAuthStore.getState().logout();
};

/** Auth API Client (IAM — 同一后端 /mdm/auth/*) */
export const authApiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  refreshThresholdSeconds: 300,
});

/** API Client (WMS — 同一后端 /mdm/stock-levels, /mdm/inbound-orders 等) */
export const apiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  refreshThresholdSeconds: 300,
  onUnauthorized: handleUnauthorized,
});

/** MDM API Client (同一后端 /mdm/api/items 等) */
export const mdmApiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  refreshThresholdSeconds: 300,
  onUnauthorized: handleUnauthorized,
});

// UI 工坊 mock 拦截器：补齐 WMS 局部实例，避免工坊模式下请求穿透到后端
enableUiWorkshopMock(authApiClient);
enableUiWorkshopMock(apiClient);
enableUiWorkshopMock(mdmApiClient);
