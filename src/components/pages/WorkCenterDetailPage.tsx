'use client';

import { ArrowLeftOutlined } from '@ant-design/icons';
import { Spin, Tag, AgGridCrudPage, designTokens, useTabStore } from '@pane/web-core';
import type { ColDef } from '@pane/web-core';
import { Typography, Button, Descriptions, Tabs } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';


import EntityCharacteristicsPanel from '../shared/EntityCharacteristicsPanel';
import NavigableLink from '../shared/NavigableLink';

import styles from './WorkCenterDetailPage.module.css';

import { useWorkCenterDetailQuery } from '@/hooks/pages/useWorkCenterQueries';

const { Text } = Typography;

import type { WorkCenterDetailResponse, NamedRef } from '@/types/mdm-relations';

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

const WorkCenterDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const workCenterId = id || '';
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);

  const [activeTab, setActiveTab] = useState('info');

  // ── Load work center detail (includes equipments + operations) ──
  const { data: detail, isLoading } = useWorkCenterDetailQuery(workCenterId);

  // ── Handlers ──
  const handleBack = useCallback(() => {
    closeTab(`workCenter:detail:${workCenterId}`);
    openTab({ key: 'work-centers', label: '工作中心', componentKey: 'WorkCentersPage' });
  }, [closeTab, openTab, workCenterId]);

  // ── AG Grid column definitions for related entities ──
  const equipmentColDefs = useMemo<ColDef[]>(() => [
    {
      headerName: '编码',
      field: 'code',
      width: 140,
      cellRenderer: (params: { data: NamedRef & Record<string, unknown> }) => {
        if (!params.data) return null;
        return (
          <NavigableLink
            tabKey={`equipment:detail:${params.data.id}`}
            tabLabel={`设备: ${params.data.name || params.data.code}`}
            componentKey="EquipmentDetailPage"
            params={{ id: params.data.id as string }}
          >
            {params.data.code as React.ReactNode}
          </NavigableLink>
        );
      },
    },
    { headerName: '名称', field: 'name', flex: 1, minWidth: 160 },
    {
      headerName: '启用状态',
      field: 'isActive',
      width: 100,
      cellRenderer: (params: { data: NamedRef & Record<string, unknown> }) => {
        if (!params.data) return null;
        return params.data.isActive
          ? <Tag color="green" className={styles.margin0}>启用</Tag>
          : <Tag color="default" className={styles.margin0}>停用</Tag>;
      },
    },
  ], []);

  const operationColDefs = useMemo<ColDef[]>(() => [
    {
      headerName: '编码',
      field: 'code',
      width: 140,
      cellRenderer: (params: { data: NamedRef & Record<string, unknown> }) => {
        if (!params.data) return null;
        return (
          <NavigableLink
            tabKey={`operation:detail:${params.data.id}`}
            tabLabel={`工序: ${params.data.name || params.data.code}`}
            componentKey="OperationDetailPage"
            params={{ id: params.data.id as string }}
          >
            {params.data.code as React.ReactNode}
          </NavigableLink>
        );
      },
    },
    { headerName: '名称', field: 'name', flex: 1, minWidth: 160 },
    {
      headerName: '启用状态',
      field: 'isActive',
      width: 100,
      cellRenderer: (params: { data: NamedRef & Record<string, unknown> }) => {
        if (!params.data) return null;
        return params.data.isActive
          ? <Tag color="green" className={styles.margin0}>启用</Tag>
          : <Tag color="default" className={styles.margin0}>停用</Tag>;
      },
    },
  ], []);

  const defaultColDef = useMemo<ColDef>(() => ({ sortable: true, resizable: true }), []);

  // ── Loading / Error states ──
  if (!workCenterId) {
    return (
      <div className={styles.padded}>
        <Text type="secondary">未指定工作中心 ID</Text>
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
        <Text type="secondary">工作中心不存在或已被删除</Text>
        <br />
        <Button onClick={handleBack} className={styles.mtvar___spacing_05}>返回列表</Button>
      </div>
    );
  }

  const equipments = (detail.equipments as Array<NamedRef & { specification?: string }>) ?? [];
  const operations = (detail.operations as Array<NamedRef & { durationMinutes?: number }>) ?? [];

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
      key: 'relations',
      label: '关联实体',
      children: (
        <div className={styles.padded2}>
          {/* ── 设备列表 ── */}
          <Text strong className={styles.mbvar___spacing_03_M}>
            设备列表 ({equipments.length})
          </Text>
          {equipments.length > 0 ? (
            <div style={{ height: Math.min(equipments.length * designTokens.gridRowHeight + designTokens.gridHeaderHeight + 2, 320), marginBottom: 'var(--spacing-06)' }}>
              <AgGridCrudPage
                rowData={equipments}
                columnDefs={equipmentColDefs}
                defaultColDef={defaultColDef}
                rowHeight={designTokens.gridRowHeight}
                headerHeight={designTokens.gridHeaderHeight}
                getRowId={(params) => params.data.id}
                suppressCellFocus
                autoSizeStrategy={{ type: 'fitGridWidth' }}
                showToolbar={false}
                enableRowSelection={false}
              />
            </div>
          ) : (
            <div className={styles.mbvar___spacing_06_M}>
              <Text type="secondary">暂无关联设备</Text>
            </div>
          )}

          {/* ── 工序列表 ── */}
          <Text strong className={styles.mbvar___spacing_03_M}>
            工序列表 ({operations.length})
          </Text>
          {operations.length > 0 ? (
            <div style={{ height: Math.min(operations.length * designTokens.gridRowHeight + designTokens.gridHeaderHeight + 2, 320) }}>
              <AgGridCrudPage
                rowData={operations}
                columnDefs={operationColDefs}
                defaultColDef={defaultColDef}
                rowHeight={designTokens.gridRowHeight}
                headerHeight={designTokens.gridHeaderHeight}
                getRowId={(params) => params.data.id}
                suppressCellFocus
                autoSizeStrategy={{ type: 'fitGridWidth' }}
                showToolbar={false}
                enableRowSelection={false}
              />
            </div>
          ) : (
            <div className={styles.p12px0}>
              <Text type="secondary">暂无关联工序</Text>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'characteristics',
      label: '扩展属性',
      children: (
        <div className={styles.flexCol}>
          <EntityCharacteristicsPanel entityType="WORK_CENTER" entityId={workCenterId} />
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
          .wc-detail-tabs .ant-tabs-content-holder { flex: 1 1 0%; min-height: 0; overflow: hidden; }
          .wc-detail-tabs .ant-tabs-content { height: 100%; }
          .wc-detail-tabs .ant-tabs-tabpane-active { height: 100%; }
        `}</style>
        <Tabs
          className={`${styles.flexCol2} wc-detail-tabs`}
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}

          tabBarStyle={{ padding: `0 ${designTokens.spacing06}px`, marginBottom: 0, flexShrink: 0 }}
        />
      </div>
    </div>
  );
};

export default WorkCenterDetailPage;
