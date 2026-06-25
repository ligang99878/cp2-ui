'use client';

import { ArrowLeftOutlined } from '@ant-design/icons';
import { Spin, Tag, designTokens, useTabStore } from '@pane/web-core';
import { Typography, Button, Descriptions, Tabs } from 'antd';
import React, { useCallback, useState } from 'react';


import EntityCharacteristicsPanel from '../shared/EntityCharacteristicsPanel';
import NavigableLink from '../shared/NavigableLink';

import styles from './EquipmentDetailPage.module.css';

import { useEquipmentDetailQuery } from '@/hooks/pages/useEquipmentDetailQueries';

import type { EquipmentDetailResponse, NamedRef } from '@/types/mdm-relations';

const { Text } = Typography;

// ── Styles ──────────────────────────────────────────────────────────────────

const headerStyle: React.CSSProperties = {
  padding: `${designTokens.spacing05}px ${designTokens.spacing06}px`,
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--spacing-04)',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--layer-01)',
  flexShrink: 0,
};

const containerStyle: React.CSSProperties = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: 'var(--background)',
  borderRadius: 'var(--border-radius)',
  border: '1px solid var(--border-default, #e6eaf0)',
  boxShadow: 'var(--shadow-02, 0 2px 6px rgba(0, 49, 83, 0.04), 0 8px 24px rgba(15, 22, 30, 0.06))',
};

const tabBodyStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

// ── Component ───────────────────────────────────────────────────────────────

const EquipmentDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const equipmentId = id || '';
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);

  const [activeTab, setActiveTab] = useState('info');

  // ── Load equipment detail ──
  const { data: detail, isLoading } = useEquipmentDetailQuery(equipmentId);

  // ── Handlers ──
  const handleBack = useCallback(() => {
    closeTab(`equipment:detail:${equipmentId}`);
    openTab({ key: 'equipments', label: '设备台账', componentKey: 'EquipmentsPage' });
  }, [closeTab, openTab, equipmentId]);

  // ── Loading / Error states ──
  if (!equipmentId) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">未指定设备 ID</Text>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.padded}>
        <Spin size="large" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">设备不存在或已被删除</Text>
        <br />
        <Button onClick={handleBack} className={styles.mtvar___spacing_05}>返回列表</Button>
      </div>
    );
  }

  // ── Tab items ──
  const tabItems = [
    {
      key: 'info',
      label: '基本信息',
      children: (
        <div className={styles.padded2}>
          <Descriptions bordered column={2} size="middle">
            <Descriptions.Item label="编码">{detail.code as React.ReactNode}</Descriptions.Item>
            <Descriptions.Item label="名称">{(detail.name as string) || '-'}</Descriptions.Item>
            <Descriptions.Item label="所属工作中心">
              {(detail.workCenter as NamedRef | null)?.name ? (
                <NavigableLink
                  tabKey={`workCenter:detail:${(detail.workCenter as NamedRef).id}`}
                  tabLabel={`工作中心: ${(detail.workCenter as NamedRef).name}`}
                  componentKey="WorkCenterDetailPage"
                  params={{ id: (detail.workCenter as NamedRef).id as string }}
                >
                  {(detail.workCenter as NamedRef).name as React.ReactNode}
                </NavigableLink>
              ) : ((detail.workCenterName as string) || '-')}
            </Descriptions.Item>
            <Descriptions.Item label="规格型号">{(detail.specification as string) || '-'}</Descriptions.Item>
            <Descriptions.Item label="描述" span={2}>{(detail.description as string) || '-'}</Descriptions.Item>
            <Descriptions.Item label="排序号">{(detail.sortOrder as number) ?? 0}</Descriptions.Item>
            <Descriptions.Item label="启用状态">
              <Tag
                color={detail.isActive ? 'green' : 'default'}
                className={styles.roundedvar___border_radius}
              >
                {detail.isActive ? '启用' : '停用'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {detail.createdAt ? new Date(detail.createdAt as string).toLocaleString() : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="更新时间">
              {detail.updatedAt ? new Date(detail.updatedAt as string).toLocaleString() : '-'}
            </Descriptions.Item>
          </Descriptions>
        </div>
      ),
    },
    {
      key: 'characteristics',
      label: '扩展属性',
      children: (
        <div className={styles.flexCol}>
          <EntityCharacteristicsPanel entityType="EQUIPMENT" entityId={equipmentId} />
        </div>
      ),
    },
  ];

  return (
    <div style={containerStyle}>
      {/* ── Header ── */}
      <div style={headerStyle}>
        <Button
          icon={<ArrowLeftOutlined />}
          type="text"
          onClick={handleBack}
          className={styles.shrink0}
        />
        <div className={styles.flexAlign}>
          <Text
            strong
            className={styles.styled}
          >
            {detail.code as React.ReactNode}{detail.name ? ` — ${detail.name as string}` : ''}
          </Text>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div style={tabBodyStyle}>
        <style>{`
          .equip-detail-tabs .ant-tabs-content-holder { flex: 1 1 0%; min-height: 0; overflow: hidden; }
          .equip-detail-tabs .ant-tabs-content { height: 100%; }
          .equip-detail-tabs .ant-tabs-tabpane-active { height: 100%; }
        `}</style>
        <Tabs
          className={`${styles.flexCol2} equip-detail-tabs`}
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}

          tabBarStyle={{ padding: `0 ${designTokens.spacing06}px`, marginBottom: 0, flexShrink: 0 }}
        />
      </div>
    </div>
  );
};

export default EquipmentDetailPage;
