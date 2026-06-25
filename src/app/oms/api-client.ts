/**
 * OMS Domain API Client
 *
 * OMS APIs are served from the same backend under /mdm/* (Ingress routing).
 * All clients share baseURL '/mdm' — no proxy, no path translation.
 */
import { createApiClient, useAuthStore } from '@pane/web-core';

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

/** OMS Backend API Client */
export const apiClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

/** MDM API Client (同一后端) */
export const mdmClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});

/** T-MDM API Client (合作伙伴主数据 - 同一后端) */
export const tmdmClient = createApiClient({
  ...zustandTokenConfig,
  baseURL: '/mdm',
  onUnauthorized: handleUnauthorized,
});
