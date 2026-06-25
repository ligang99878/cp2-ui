import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { Spin, Tag, PaneCard } from '@pane/web-core';
import { Row, Col, Descriptions, Typography } from 'antd';
import React, { useMemo } from 'react';

import styles from './SystemHealthPage.module.css';

import { useSystemHealthCheckQuery } from '@/hooks/pages/useSystemQueries';

const { Text } = Typography;

/* ── helpers ───────────────────────────────────────────────────── */

function StatusTag({ ok }: { ok: boolean }) {
  return ok ? (
    <Tag icon={<CheckCircleOutlined />} color="success">正常</Tag>
  ) : (
    <Tag icon={<CloseCircleOutlined />} color="error">异常</Tag>
  );
}

function ResponseTimeTag({ ms }: { ms: number }) {
  const color = ms < 200 ? 'success' : ms < 500 ? 'warning' : 'error';
  const icon = <ClockCircleOutlined />;
  return <Tag icon={icon} color={color}>{ms} ms</Tag>;
}

/* ── component ────────────────────────────────────────────────── */

const SystemHealthPage: React.FC = () => {
  /* health check */
  const { data: health, isLoading: healthLoading } = useSystemHealthCheckQuery();

  /* version info */
  const versionInfo = useMemo(() => ({
    framework: 'Next.js',
    runtime: typeof window !== 'undefined' ? 'Browser' : 'SSR',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.split(' ').pop() || '-' : '-',
  }), []);

  return (
    <div className={styles.page}>
      <Spin spinning={healthLoading}>
        <Row gutter={[16, 16]}>
          {/* ── Service Status Card ─────────────────────────── */}
          <Col xs={24} lg={12}>
            <PaneCard className={styles.card} title={<span className={styles.cardTitle}>服务状态</span>}>
              <Descriptions column={1} size="small" colon={false} className={styles.desc}>
                <Descriptions.Item label="API 服务器">
                  <StatusTag ok={health?.serverOnline ?? false} />
                </Descriptions.Item>
                <Descriptions.Item label="数据库连接">
                  <StatusTag ok={health?.dbConnected ?? false} />
                </Descriptions.Item>
                <Descriptions.Item label="API 响应时间">
                  {health ? <ResponseTimeTag ms={health.responseTime} /> : '-'}
                </Descriptions.Item>
              </Descriptions>
            </PaneCard>
          </Col>

          {/* ── Environment Card ────────────────────────────── */}
          <Col xs={24} lg={12}>
            <PaneCard className={styles.card} title={<span className={styles.cardTitle}>环境信息</span>}>
              <Descriptions column={1} size="small" colon={false} className={styles.desc}>
                <Descriptions.Item label="前端框架">
                  <Tag color="blue">{versionInfo.framework}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="运行环境">
                  <Tag>{versionInfo.runtime}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="API 地址">
                  <Text copyable className={styles.apiUrl}>
                    {import.meta.env.VITE_API_URL || 'http://localhost:3003'}
                  </Text>
                </Descriptions.Item>
              </Descriptions>
            </PaneCard>
          </Col>
        </Row>
      </Spin>
    </div>
  );
};

export default SystemHealthPage;
