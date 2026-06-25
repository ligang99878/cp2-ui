import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createTaroStorageAdapter } from '../lib/taro-storage-adapter';

// User 对象的最小已知字段；其余动态字段以 unknown 兜底，避免 any
export interface User {
  id?: string;
  username?: string;
  realName?: string | null;
  tenantId?: string | null;
  tenantName?: string | null;
  status?: string;
  roles?: string[];
  menuPerms?: Record<string, unknown>;
  allMemberships?: MembershipSummary[] | null;
  [key: string]: unknown;
}

export interface MembershipSummary {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantCode: string;
  identityType: string;
  memberType: string;
  sourceType: string;
  displayName?: string | null;
  status: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  /** Opaque refresh token for obtaining new access tokens */
  refreshToken: string | null;
  allMemberships: MembershipSummary[] | null;
  /** Pre-auth token for two-step login (selecting tenant) */
  preAuthToken: string | null;
  /** Pending memberships for identity selection */
  pendingMemberships: MembershipSummary[] | null;
  /** Minimal user info during pre-auth phase */
  preAuthUser: Pick<User, 'id' | 'username' | 'realName'> | null;
  /**
   * 平台用户操作租户数据时显式选定的租户 ID。
   * 优先级高于 user.tenantId，驱动 API Client 注入 X-Tenant-Id header。
   * 普通租户用户此字段为 null（使用 user.tenantId）。
   */
  activeTenantId: string | null;
  setAuth: (user: User, accessToken: string, refreshToken?: string) => void;
  setPreAuth: (
    preAuthToken: string,
    user: Pick<User, 'id' | 'username' | 'realName'>,
    memberships: MembershipSummary[],
  ) => void;
  clearPreAuth: () => void;
  logout: () => void;
  isAuthenticated: () => boolean;
  isSelectingIdentity: () => boolean;
  /** 平台用户：设置当前操作的租户 ID */
  setActiveTenantId: (tenantId: string | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      allMemberships: null,
      preAuthToken: null,
      pendingMemberships: null,
      preAuthUser: null,
      activeTenantId: null,
      setAuth: (user, accessToken, refreshToken) =>
        set({
          user,
          accessToken,
          refreshToken: refreshToken ?? null,
          allMemberships: user.allMemberships ?? null,
          preAuthToken: null,
          pendingMemberships: null,
          preAuthUser: null,
          activeTenantId: null,
        }),
      setPreAuth: (preAuthToken, user, memberships) =>
        set({
          preAuthToken,
          preAuthUser: user,
          pendingMemberships: memberships,
          accessToken: null,
          user: null,
        }),
      clearPreAuth: () =>
        set({
          preAuthToken: null,
          pendingMemberships: null,
          preAuthUser: null,
        }),
      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          allMemberships: null,
          preAuthToken: null,
          pendingMemberships: null,
          preAuthUser: null,
          activeTenantId: null,
        }),
      isAuthenticated: () => !!get().accessToken,
      isSelectingIdentity: () => !!get().preAuthToken && !!get().pendingMemberships,
      setActiveTenantId: (tenantId) => set({ activeTenantId: tenantId }),
    }),
    {
      name: 'auth-storage',
      storage: createTaroStorageAdapter(),
    },
  ),
);
