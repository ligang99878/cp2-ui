/**
 * usePermission 单元测试
 *
 * 验证权限判断逻辑：
 * - hasMenu：有/无菜单权限
 * - hasOp：有/无操作权限
 * - isFilterDenied：数据过滤器判定
 * - getMenuGrant：获取完整授权对象
 * - getAccessibleMenus：获取系统下所有可访问菜单
 * - 未登录时返回默认空权限
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePermission } from '../../src/hooks/usePermission';
import { useAuthStore } from '../../src/stores/auth.store';
import type { MenuPermissionGrant, UserPermissionMap } from '@pane/shared';

// ── Mock zustand/middleware persist 避免 sessionStorage 报错 ──
vi.mock('zustand/middleware', () => ({
  persist: (fn: unknown) => fn,
  createJSONStorage: () => () => null,
}));

// ── 测试数据 ─────────────────────────────────────────────────

const mockMenuPerms: UserPermissionMap = {
  'iam:users': {
    ops: ['create', 'update', 'delete'],
    df: ['other_users_data'],
    cols: '*',
  },
  'iam:roles': {
    ops: ['create', 'read'],
    df: [],
    cols: ['name', 'description'],
  },
  'mdm:materials': {
    ops: ['read'],
    df: ['sensitive_price'],
    cols: '*',
  },
};

// ── 测试 ─────────────────────────────────────────────────────

describe('usePermission', () => {
  beforeEach(() => {
    // 重置 auth store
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

  describe('未登录状态', () => {
    it('hasMenu 应返回 false', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasMenu('iam', 'users')).toBe(false);
    });

    it('hasOp 应返回 false', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasOp('iam', 'users', 'create')).toBe(false);
    });

    it('menuPerms 应为空对象', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.menuPerms).toEqual({});
    });
  });

  describe('有权限场景', () => {
    beforeEach(() => {
      useAuthStore.setState({
        user: { id: 'u1', username: 'admin', menuPerms: mockMenuPerms },
        accessToken: 'at',
      });
    });

    it('hasMenu 有菜单权限时应返回 true', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasMenu('iam', 'users')).toBe(true);
    });

    it('hasMenu 无菜单权限时应返回 false', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasMenu('iam', 'nonexistent')).toBe(false);
    });

    it('hasOp 有操作权限时应返回 true', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasOp('iam', 'users', 'create')).toBe(true);
    });

    it('hasOp 无操作权限时应返回 false', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.hasOp('iam', 'users', 'export')).toBe(false);
    });

    it('isFilterDenied 对已拒绝过滤器应返回 true', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.isFilterDenied('iam', 'users', 'other_users_data')).toBe(true);
    });

    it('isFilterDenied 对未拒绝过滤器应返回 false', () => {
      const { result } = renderHook(() => usePermission());
      expect(result.current.isFilterDenied('iam', 'users', 'own_data')).toBe(false);
    });

    it('getMenuGrant 应返回完整授权对象', () => {
      const { result } = renderHook(() => usePermission());
      const grant = result.current.getMenuGrant('iam', 'users');
      expect(grant).toEqual(mockMenuPerms['iam:users']);
    });

    it('getMenuGrant 对不存在菜单应返回 undefined', () => {
      const { result } = renderHook(() => usePermission());
      const grant = result.current.getMenuGrant('iam', 'nonexistent');
      expect(grant).toBeUndefined();
    });

    it('getAccessibleMenus 应返回指定系统下所有可访问菜单 code', () => {
      const { result } = renderHook(() => usePermission());
      const menus = result.current.getAccessibleMenus('iam');
      expect(menus).toContain('users');
      expect(menus).toContain('roles');
      expect(menus).toHaveLength(2);
    });
  });
});
