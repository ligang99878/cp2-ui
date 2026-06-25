import { AppstoreOutlined } from '@ant-design/icons';
import { useAuthStore, PaneCard } from '@pane/web-core';
import { Typography } from 'antd';

import styles from './DashboardPage.module.css';


const { Title, Text } = Typography;

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div>
      <Title level={4} className={styles.weight600}>
        仪表盘
      </Title>

      <PaneCard className={styles.padded}>
          <AppstoreOutlined className={styles.mb16} />
          <Title level={4}>
            欢迎使用 Pane PANEORDER
          </Title>
          <Text type="secondary">
            {user?.realName || user?.username || '用户'}，您好！请从左侧菜单选择要管理的数据。
          </Text>
      </PaneCard>
    </div>
  );
}
