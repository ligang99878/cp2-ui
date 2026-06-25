/**
 * useAuthStore 单元测试
 *
 * 验证认证状态管理的核心行为：
 * - 初始状态：所有字段为 null
 * - setAuth：设置用户和 token，清空 preAuth 状态
 * - setPreAuth / clearPreAuth：两步登录流程
 * - logout：完全清空
 * - isAuthenticated / isSelectingIdentity：派生状态
 * - setActiveTenantId：平台用户切换租户
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../../src/stores/auth.store';
import type { MembershipSummary } from '../../src/stores/auth.store';

// ── 测试数据 ─────────────────────────────────────────────────

const mockMemberships: MembershipSummary[] = [
  {
    id: 'mem-1',
    tenantId: 'tenant-uuid-1',
    tenantName: '演示租户',
    tenantCode: 'demo-corp',
    identityType: 'TENANT',
    memberType: 'ADMIN',
    sourceType: 'DIRECT',
    status: 'ACTIVE',
  },
];

// ── 测试 ─────────────────────────────────────────────────────

describe('useAuthStore', () => {
  beforeEach(() => {
    // 每次测试前重置 store 到初始状态
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      allMemberships: null,
      preAuthToken: null,
      pendingMemberships: null,
      preAuthUser: null,
      activeTenantId: null,
    });
  });

  describe('初始状态', () => {
    it('所有字段应为 null', () => {
      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.allMemberships).toBeNull();
      expect(state.preAuthToken).toBeNull();
      expect(state.pendingMemberships).toBeNull();
      expect(state.preAuthUser).toBeNull();
      expect(state.activeTenantId).toBeNull();
    });

    it('isAuthenticated() 在初始状态应返回 false', () => {
      expect(useAuthStore.getState().isAuthenticated()).toBe(false);
    });

    it('isSelectingIdentity() 在初始状态应返回 false', () => {
      expect(useAuthStore.getState().isSelectingIdentity()).toBe(false);
    });
  });

  describe('setAuth', () => {
    it('应设置用户和 accessToken，并同步 allMemberships', () => {
      const user = {
        id: 'user-1',
        username: 'admin',
        allMemberships: mockMemberships,
      };

      useAuthStore.getState().setAuth(user, 'access-token-123', 'refresh-token-456');

      const state = useAuthStore.getState();
      expect(state.user).toEqual(user);
      expect(state.accessToken).toBe('access-token-123');
      expect(state.refreshToken).toBe('refresh-token-456');
      expect(state.allMemberships).toEqual(mockMemberships);
    });

    it('不传 refreshToken 时应设为 null', () => {
      useAuthStore.getState().setAuth({ id: 'u1', username: 'test' }, 'at');

      expect(useAuthStore.getState().refreshToken).toBeNull();
    });

    it('应清空 preAuth 相关状态', () => {
      // 先进入 preAuth 状态
      useAuthStore.setState({
        preAuthToken: 'pre-at',
        preAuthUser: { id: 'u1', username: 'test' },
        pendingMemberships: mockMemberships,
      });

      useAuthStore.getState().setAuth({ id: 'u1', username: 'test' }, 'at');

      const state = useAuthStore.getState();
      expect(state.preAuthToken).toBeNull();
      expect(state.preAuthUser).toBeNull();
      expect(state.pendingMemberships).toBeNull();
    });

    it('isAuthenticated() 应返回 true', () => {
      useAuthStore.getState().setAuth({ id: 'u1', username: 'test' }, 'at');

      expect(useAuthStore.getState().isAuthenticated()).toBe(true);
    });
  });

  describe('setPreAuth / clearPreAuth', () => {
    it('setPreAuth 应设置 preAuthToken、preAuthUser 和 pendingMemberships', () => {
      useAuthStore.getState().setPreAuth('pre-token', { id: 'u1', username: 'admin' }, mockMemberships);

      const state = useAuthStore.getState();
      expect(state.preAuthToken).toBe('pre-token');
      expect(state.preAuthUser).toEqual({ id: 'u1', username: 'admin' });
      expect(state.pendingMemberships).toEqual(mockMemberships);
    });

    it('setPreAuth 应清空 accessToken 和 user（进入身份选择阶段）', () => {
      useAuthStore.setState({ accessToken: 'old-at', user: { id: 'u1', username: 'test' } });

      useAuthStore.getState().setPreAuth('pre-token', { id: 'u1', username: 'admin' }, mockMemberships);

      expect(useAuthStore.getState().accessToken).toBeNull();
      expect(useAuthStore.getState().user).toBeNull();
    });

    it('isSelectingIdentity() 在 setPreAuth 后应返回 true', () => {
      useAuthStore.getState().setPreAuth('pre-token', { id: 'u1', username: 'admin' }, mockMemberships);

      expect(useAuthStore.getState().isSelectingIdentity()).toBe(true);
    });

    it('clearPreAuth 应清空 preAuth 相关状态', () => {
      useAuthStore.getState().setPreAuth('pre-token', { id: 'u1', username: 'admin' }, mockMemberships);
      useAuthStore.getState().clearPreAuth();

      const state = useAuthStore.getState();
      expect(state.preAuthToken).toBeNull();
      expect(state.preAuthUser).toBeNull();
      expect(state.pendingMemberships).toBeNull();
    });
  });

  describe('logout', () => {
    it('应完全清空所有认证状态', () => {
      useAuthStore.getState().setAuth({ id: 'u1', username: 'test' }, 'at', 'rt');
      useAuthStore.getState().setActiveTenantId('tenant-1');

      useAuthStore.getState().logout();

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.allMemberships).toBeNull();
      expect(state.activeTenantId).toBeNull();
    });

    it('logout 后 isAuthenticated() 应返回 false', () => {
      useAuthStore.getState().setAuth({ id: 'u1', username: 'test' }, 'at');
      useAuthStore.getState().logout();

      expect(useAuthStore.getState().isAuthenticated()).toBe(false);
    });
  });

  describe('setActiveTenantId', () => {
    it('应设置 activeTenantId', () => {
      useAuthStore.getState().setActiveTenantId('tenant-uuid-1');

      expect(useAuthStore.getState().activeTenantId).toBe('tenant-uuid-1');
    });

    it('传入 null 应清空 activeTenantId', () => {
      useAuthStore.getState().setActiveTenantId('tenant-uuid-1');
      useAuthStore.getState().setActiveTenantId(null);

      expect(useAuthStore.getState().activeTenantId).toBeNull();
    });
  });
});
