'use client';

import {
  LogoutOutlined,
  LockOutlined,
  IdcardOutlined,
  CreditCardOutlined,
  SwapOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import { Tag, App } from 'antd';
import type { MenuProps } from 'antd';
import { useState, useCallback, useMemo } from 'react';
import { useAuthStore } from '../../stores/auth.store';
import { useTabStore, useRawTabStore } from '../../stores/tab.store';
import { useUserScope } from '../../hooks/useUserScope';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { SOURCE_TYPE_LABELS, SOURCE_TYPE_COLORS } from '../../constants/identity';
import ChangePasswordModal from '../auth/ChangePasswordModal';
import { StandardDashboardHeader } from './StandardDashboardHeader';

interface DashboardHeaderProps {
  /** 侧边栏是否收起 */
  collapsed: boolean;
}

export default function DashboardHeader({ collapsed }: DashboardHeaderProps) {
  const { authApiClient, apiClient, headerExtra } = useSiteConfig();
  const client = authApiClient ?? apiClient;
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const setAuth = useAuthStore((s) => s.setAuth);
  const allMemberships = useAuthStore((s) => s.allMemberships);
  const openTab = useTabStore((s) => s.openTab);
  const userScope = useUserScope();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const { message } = App.useApp();

  const currentMembershipId = user?.membership?.id;
  const currentTenantName = useMemo(() => {
    if (!allMemberships || !currentMembershipId) return null;
    const current = allMemberships.find((m) => m.id === currentMembershipId);
    return current?.tenantName ?? null;
  }, [allMemberships, currentMembershipId]);

  const handleLogout = useCallback(() => {
    // Fire-and-forget（发完即忘）：通知后端撤销 refresh token（不等待结果）
    if (refreshToken) {
      const token = useAuthStore.getState().accessToken;
      fetch('/api/mdm/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {}); // 静默忽略（后端撤销 token 是尽力而为）
    }
    // 立即执行本地登出（同步，不被 async 阻塞）
    logout();
  }, [refreshToken, logout]);

  const handleSwitchIdentity = useCallback(
    async (membershipId: string) => {
      setSwitchingId(membershipId);
      try {
        const res = await client.post('/auth/switch-identity', { membershipId });
        // 兼容后端 TransformInterceptor 包装：拦截器通常已解包，但防御性回退
        const { accessToken, user: newUser } = res.data?.data ?? res.data;
        setAuth(newUser, accessToken);
        useRawTabStore.getState().closeAllTabs();
        window.location.href = '/';
      } catch (err: unknown) {
        const e = err as { data?: { message?: string }; message?: string };
        message.error(e.data?.message || e.message || '切换身份失败');
        setSwitchingId(null);
      }
    },
    [client, setAuth, message],
  );

  const dropdownItems: MenuProps['items'] = useMemo(() => {
    const items: MenuProps['items'] = [];
    const showIdentitySwitch = allMemberships && allMemberships.length > 1;

    // ── 账号信息头（account info header） ──
    items.push({
      key: 'account-info',
      label: (
        <div style={{ padding: '4px 0', lineHeight: 1.4 }}>
          <div style={{ fontWeight: 600 }}>{user?.realName || user?.username || 'User'}</div>
          {user?.realName && user?.username && user.realName !== user.username && (
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{user.username}</div>
          )}
        </div>
      ),
      disabled: true,
    });

    items.push({ type: 'divider' });

    // ── 个人资料 ──
    items.push({
      key: 'account-profile',
      icon: <IdcardOutlined />,
      label: '个人资料',
      onClick: () =>
        openTab({ key: 'AccountProfilePage', label: '个人资料', componentKey: 'AccountProfilePage' }),
    });

    // ── 修改密码 ──
    items.push({
      key: 'change-password',
      icon: <LockOutlined />,
      label: '修改密码',
      onClick: () => setPasswordModalOpen(true),
    });

    // ── 订阅管理（仅租户身份可见） ──
    if (userScope === 'tenant') {
      items.push({
        key: 'tenant-subscription',
        icon: <CreditCardOutlined />,
        label: '订阅管理',
        onClick: () =>
          openTab({
            key: 'TenantSubscriptionPage',
            label: '订阅管理',
            componentKey: 'TenantSubscriptionPage',
          }),
      });
    }

    items.push({ type: 'divider' });

    // ── 身份切换（switch identity，多 membership 时才显示） ──
    if (showIdentitySwitch) {
      items.push({
        key: 'identity-header',
        label: '切换身份',
        type: 'group',
      });

      for (const m of allMemberships) {
        const isCurrent = m.id === currentMembershipId;
        const label = m.displayName || SOURCE_TYPE_LABELS[m.sourceType] || m.sourceType;
        items.push({
          key: m.id,
          icon: isCurrent ? <CheckOutlined /> : <SwapOutlined />,
          label: (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span>{label}</span>
              <Tag
                color={SOURCE_TYPE_COLORS[m.sourceType] || 'default'}
                style={{ marginRight: 0, fontSize: 11, lineHeight: '18px', padding: '0 5px' }}
              >
                {SOURCE_TYPE_LABELS[m.sourceType] || m.sourceType}
              </Tag>
              {switchingId === m.id && <span style={{ fontSize: 12, color: '#999' }}>...</span>}
            </span>
          ),
          disabled: isCurrent || !!switchingId,
          onClick: () => handleSwitchIdentity(m.id),
        });
      }

      items.push({ type: 'divider' });
    }

    // ── 退出登录 ──
    items.push({
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: handleLogout,
    });

    return items;
  }, [
    user,
    allMemberships,
    currentMembershipId,
    switchingId,
    handleSwitchIdentity,
    handleLogout,
    openTab,
    userScope,
  ]);

  return (
    <>
      <StandardDashboardHeader
        collapsed={collapsed}
        fullLogoSrc="/images/logo-zqianli-brand.png"
        collapsedLogoSrc="/images/logo-zqianli-icon.png"
        tenantName={currentTenantName}
        menuItems={dropdownItems}
        headerExtra={headerExtra}
      />
      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </>
  );
}
