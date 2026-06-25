import {
  AppstoreOutlined,
  DatabaseOutlined,
  ApartmentOutlined,
  NodeIndexOutlined,
  ToolOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import { Spin, PaneCard } from '@pane/web-core';
import { Row, Col, Statistic } from 'antd';
import React from 'react';

import styles from './UsageStatsPage.module.css';

import { useUsageStatsQuery } from '@/hooks/pages/useSystemQueries';

/* ── helpers ──────────────────────────────────────────────────── */

interface StatItem {
  key: string;
  label: string;
  endpoint: string;
  icon: React.ReactNode;
  color: string;
}

const STAT_ITEMS: StatItem[] = [
  { key: 'item-categories', label: '物料分类', endpoint: '/api/item-categories', icon: <AppstoreOutlined />, color: 'var(--interactive)' },
  { key: 'items', label: '物料主数据', endpoint: '/api/items', icon: <DatabaseOutlined />, color: 'var(--support-success)' },
  { key: 'boms', label: 'BOM 数量', endpoint: '/api/boms', icon: <ApartmentOutlined />, color: 'var(--link-primary-hover)' },
  { key: 'routings', label: '工艺路线', endpoint: '/routings', icon: <NodeIndexOutlined />, color: 'var(--support-error)' },
  { key: 'operations', label: '工序定义', endpoint: '/api/operations', icon: <ToolOutlined />, color: 'var(--link-primary-hover)' },
  { key: 'units-of-measure', label: '计量单位', endpoint: '/api/units-of-measure', icon: <DashboardOutlined />, color: 'var(--support-info)' },
];

/* ── component ────────────────────────────────────────────────── */

const UsageStatsPage: React.FC = () => {
  const { data, isLoading } = useUsageStatsQuery(STAT_ITEMS);

  return (
    <div className={styles.page}>
      <Spin spinning={isLoading}>
        <Row gutter={[16, 16]}>
          {STAT_ITEMS.map((item) => (
            <Col key={item.key} xs={24} sm={12} md={8} lg={6}>
              <PaneCard className={styles.card} hoverable>
                <Statistic
                  title={<span className={styles.cardTitle}>{item.label}</span>}
                  value={data?.[item.key] ?? '-'}
                  prefix={<span className={styles.cardIcon} style={{ color: item.color }}>{item.icon}</span>}
                />
              </PaneCard>
            </Col>
          ))}
        </Row>
      </Spin>
    </div>
  );
};

export default UsageStatsPage;
