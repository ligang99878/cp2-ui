import { DatabaseOutlined } from '@ant-design/icons';
import { useAuthStore, designTokens, PaneCard } from '@pane/web-core';
import { Typography } from 'antd';
import React from 'react';

import styles from './WelcomePage.module.css';

const { Title, Paragraph } = Typography;

/**
 * WelcomePage — Landing page shown when no tabs are open.
 * Displays a welcome message with the current user's name.
 */
export default function WelcomePage() {
  const user = useAuthStore((s) => s.user);
  const displayName = user?.realName || user?.username || 'User';

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.flexCenter}>
        <PaneCard
          preset="COMPACT"
          style={{ maxWidth: 520, textAlign: 'center' }}
        >
          <DatabaseOutlined
            style={{
              fontSize: 48,
              color: designTokens.interactive,
              marginBottom: designTokens.spacing05
            }}
          />
          <Title level={4}>欢迎, {displayName}</Title>
          <Paragraph type='secondary'>请从左侧菜单选择功能模块开始使用</Paragraph>
        </PaneCard>
      </div>
    </div>
  );
}
