'use client';

import React from 'react';

import { BellOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Badge, ConfigProvider, Dropdown } from 'antd';
import type { MenuProps, ThemeConfig } from 'antd';

import { designTokens as dt } from '../../styles/design-tokens';

const headerIconTheme: ThemeConfig = {
  token: {
    colorTextBase: dt.headerText,
    colorIcon: dt.headerText,
    colorIconHover: dt.headerText,
  },
};

const dropdownTheme: ThemeConfig = {
  token: {
    colorTextBase: dt.textPrimary,
    colorIcon: dt.textPlaceholder,
    colorIconHover: dt.textPrimary,
  },
};

export interface StandardDashboardHeaderProps {
  collapsed: boolean;
  fullLogoSrc: string;
  collapsedLogoSrc: string;
  menuItems: MenuProps['items'];
  tenantName?: string | null;
  logoAlt?: string;
  notificationCount?: number;
  /** Extra content rendered in the right area before the notification bell (e.g. workshop entry button) */
  headerExtra?: React.ReactNode;
}

export function StandardDashboardHeader({
  collapsed,
  fullLogoSrc,
  collapsedLogoSrc,
  menuItems,
  tenantName,
  logoAlt = 'ZQIANLI',
  notificationCount = 0,
  headerExtra,
}: StandardDashboardHeaderProps) {
  return (
    <header className="dashboard-header">
      <div className={`dashboard-header__logo${collapsed ? ' dashboard-header__logo--collapsed' : ''}`}>
        <img
          src={collapsed ? collapsedLogoSrc : fullLogoSrc}
          alt={logoAlt}
          className="dashboard-header__logo-img"
        />
      </div>

      <div className="dashboard-header__content" />

      <ConfigProvider theme={headerIconTheme}>
        <div className="dashboard-header__user">
          {tenantName && (
            <span className="dashboard-header__tenant-name">{tenantName}</span>
          )}
          {headerExtra}
          <Badge count={notificationCount} size="small">
            <div className="dashboard-header__notification" aria-label="通知">
              <BellOutlined />
            </div>
          </Badge>
          <ConfigProvider theme={dropdownTheme}>
            <Dropdown
              menu={{ items: menuItems }}
              placement="bottomRight"
              trigger={['hover']}
              styles={{ root: { minWidth: dt.sidebarWidth + dt.spacing05 + dt.spacing02 } }}
            >
              <div className="dashboard-header__user-info">
                <Avatar
                  size={dt.heightSm}
                  icon={<UserOutlined />}
                  className="dashboard-header__avatar"
                />
              </div>
            </Dropdown>
          </ConfigProvider>
        </div>
      </ConfigProvider>
    </header>
  );
}
