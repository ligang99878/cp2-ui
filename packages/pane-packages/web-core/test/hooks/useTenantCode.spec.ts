/**
 * useTenantCode / useTenantId 单元测试
 *
 * 验证租户信息获取逻辑：
 * - 租户账号登录：从 user.membership 读取 tenantCode / tenantId
 * - 平台账号登录（无 membership）：返回 null
 * - 未登录：返回 null
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useTenantCode } from '../../src/hooks/useTenantCode';
import { useTenantId } from '../../src/hooks/useTenantId';
import { useAuthStore } from '../../src/stores/auth.store';

// ── Mock zustand/middleware persist 避免 sessionStorage 报错 ──
vi.mock('zustand/middleware', () => ({
  persist: (fn: unknown) => fn,
  createJSONStorage: () => () => null,
}));

// ── 测试 ─────────────────────────────────────────────────────

describe('useTenantCode', () => {
  beforeEach(() => {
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

  it('未登录时应返回 null', () => {
    const { result } = renderHook(() => useTenantCode());
    expect(result.current).toBeNull();
  });

  it('租户账号登录时应返回 membership.tenantCode', () => {
    useAuthStore.setState({
      user: {
        id: 'u1',
        username: 'tenant-admin',
        membership: { tenantCode: 'demo-corp', id: 'mem-1' },
      },
      accessToken: 'at',
    });

    const { result } = renderHook(() => useTenantCode());
    expect(result.current).toBe('demo-corp');
  });

  it('平台账号登录（无 membership）时应返回 null', () => {
    useAuthStore.setState({
      user: { id: 'u1', username: 'platform-admin' },
      accessToken: 'at',
    });

    const { result } = renderHook(() => useTenantCode());
    expect(result.current).toBeNull();
  });
});

describe('useTenantId', () => {
  beforeEach(() => {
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

  it('未登录时应返回 null', () => {
    const { result } = renderHook(() => useTenantId());
    expect(result.current).toBeNull();
  });

  it('租户账号登录时应返回 membership.tenantId（UUID）', () => {
    useAuthStore.setState({
      user: {
        id: 'u1',
        username: 'tenant-admin',
        membership: { tenantId: '550e8400-e29b-41d4-a716-446655440000', id: 'mem-1' },
      },
      accessToken: 'at',
    });

    const { result } = renderHook(() => useTenantId());
    expect(result.current).toBe('550e8400-e29b-41d4-a716-446655440000');
  });

  it('平台账号登录（无 membership）时应返回 null', () => {
    useAuthStore.setState({
      user: { id: 'u1', username: 'platform-admin' },
      accessToken: 'at',
    });

    const { result } = renderHook(() => useTenantId());
    expect(result.current).toBeNull();
  });
});
