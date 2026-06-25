import { CheckCircleOutlined, ClockCircleOutlined, TrophyOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Space, Spin, designTokens, AgGridCrudPage, CapsuleTabs, PaneCard } from '@pane/web-core';
import { Row, Col, Divider, Statistic, Select, Empty, Progress } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo } from 'react';

import {
  MOCK_MY_PERFORMANCE_WEEKLY,
  MOCK_MY_PERFORMANCE_DAILY,
  MOCK_RANKING_WEEKLY,
  MOCK_RANKING_DAILY
} from '../mock-data';

import styles from './PerformancePage.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

// ─── 类型定义 ─────────────────────────────────────────────────────────

interface PerformanceSnapshot {
  id: string;
  tenantId: string;
  userId: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  totalTasks: number;
  completedTasks: number;
  completedOnTime: number;
  overdueTasks: number;
  completionRate: number;
  onTimeRate: number;
  avgProcessingHours: number;
  computedAt: string;
}

// ─── 常量 ──────────────────────────────────────────────────────────────

const PERIOD_OPTIONS = [
  { value: 'DAILY', label: '按日' },
  { value: 'WEEKLY', label: '按周' }
];

// ─── 组件 ──────────────────────────────────────────────────────────────

export function PerformancePageContent() {
  const [periodType, setPeriodType] = useState('WEEKLY');
  const myPerformance = useMemo<PerformanceSnapshot[]>(
    () => (periodType === 'WEEKLY' ? MOCK_MY_PERFORMANCE_WEEKLY : MOCK_MY_PERFORMANCE_DAILY),
    [periodType]
  );
  const ranking = useMemo<PerformanceSnapshot[]>(
    () => (periodType === 'WEEKLY' ? MOCK_RANKING_WEEKLY : MOCK_RANKING_DAILY),
    [periodType]
  );
  const [loading] = useState(false);
  const [rankingLoading] = useState(false);

  // ─── 计算摘要 ──────────────────────────────────────────────────────

  const latestSnapshot = myPerformance.length > 0 ? myPerformance[0] : null;

  // ─── 排名表格列 ────────────────────────────────────────────────────

  const rankingColumns: ColDef<PerformanceSnapshot>[] = [
    {
      headerName: '排名',
      width: 70,
      cellRenderer: (params: ICellRendererParams) => {
        const index = params.node?.rowIndex ?? 0;
        if (index === 0) return <TrophyOutlined className={styles.rankIconGold} />;
        if (index === 1) return <TrophyOutlined className={styles.rankIconSilver} />;
        if (index === 2) return <TrophyOutlined className={styles.rankIconBronze} />;
        return index + 1;
      }
    },
    {
      headerName: '用户ID',
      field: 'userId',
      width: 200
    },
    {
      headerName: '完成率',
      field: 'completionRate',
      width: 180,
      cellRenderer: (params: ICellRendererParams) => (
        <Progress
          percent={Math.round(params.value)}
          size='small'
          status={params.value >= 80 ? 'success' : params.value >= 50 ? 'normal' : 'exception'}
        />
      )
    },
    {
      headerName: '准时率',
      field: 'onTimeRate',
      width: 180,
      cellRenderer: (params: ICellRendererParams) => (
        <Progress
          percent={Math.round(params.value)}
          size='small'
          strokeColor={
            params.value >= 90 ? designTokens.supportSuccess : params.value >= 70 ? designTokens.blue60 : designTokens.supportError
          }
        />
      )
    },
    {
      headerName: '完成任务',
      field: 'completedTasks',
      width: 100,
      cellStyle: { textAlign: 'center' }
    },
    {
      headerName: '总任务',
      field: 'totalTasks',
      width: 100,
      cellStyle: { textAlign: 'center' }
    },
    {
      headerName: '平均耗时(h)',
      field: 'avgProcessingHours',
      width: 120,
      cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams) => params.value.toFixed(1)
    }
  ];

  // ─── 历史记录表格列 ────────────────────────────────────────────────

  const historyColumns: ColDef<PerformanceSnapshot>[] = [
    {
      headerName: '周期',
      width: 200,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PerformanceSnapshot;
        return `${dayjs(record.periodStart).format('MM/DD')} - ${dayjs(record.periodEnd).format('MM/DD')}`;
      }
    },
    {
      headerName: '完成率',
      field: 'completionRate',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => `${Math.round(params.value)}%`
    },
    {
      headerName: '准时率',
      field: 'onTimeRate',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => `${Math.round(params.value)}%`
    },
    {
      headerName: '完成/总数',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PerformanceSnapshot;
        return `${record.completedTasks}/${record.totalTasks}`;
      }
    },
    {
      headerName: '逾期',
      field: 'overdueTasks',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => (
        <span
          style={{
            color: params.value > 0 ? designTokens.supportError : designTokens.supportSuccess
          }}
        >
          {params.value}
        </span>
      )
    },
    {
      headerName: '平均耗时(h)',
      field: 'avgProcessingHours',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => params.value.toFixed(1)
    }
  ];

  // ─── 渲染 ──────────────────────────────────────────────────────────

  return (
    <div className={styles.pageContainer}>
      {/* 周期选择 */}
      <PaneCard size='small'>
        <Space>
          <span className={styles.periodLabel}>统计周期：</span>
          <Select
            className={styles.periodSelect}
            value={periodType}
            onChange={setPeriodType}
            options={PERIOD_OPTIONS}
          />
        </Space>
      </PaneCard>

      {/* 个人绩效摘要 */}
      <Spin spinning={loading}>
        {latestSnapshot ? (
          <Row gutter={16}>
            <Col span={6}>
              <PaneCard>
                <Statistic
                  title='完成率'
                  value={Math.round(latestSnapshot.completionRate)}
                  suffix='%'
                  prefix={<CheckCircleOutlined className={styles.iconSuccess} />}
                  styles={{
                    content: { color: designTokens.supportSuccess }
                  }}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard>
                <Statistic
                  title='准时率'
                  value={Math.round(latestSnapshot.onTimeRate)}
                  suffix='%'
                  prefix={<ClockCircleOutlined className={styles.iconInteractive} />}
                  styles={{ content: { color: designTokens.blue60 } }}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard>
                <Statistic
                  title='平均处理时长'
                  value={latestSnapshot.avgProcessingHours}
                  suffix='h'
                  precision={1}
                  prefix={<ThunderboltOutlined className={styles.iconPurple} />}
                  styles={{
                    content: { color: designTokens.supportInfoBg }
                  }}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard>
                <Statistic
                  title='已完成任务'
                  value={latestSnapshot.completedTasks}
                  suffix={`/ ${latestSnapshot.totalTasks}`}
                  prefix={<TrophyOutlined className={styles.iconWarning} />}
                  styles={{
                    content: { color: designTokens.supportWarning }
                  }}
                />
              </PaneCard>
            </Col>
          </Row>
        ) : (
          <PaneCard>
            <Empty description='暂无绩效数据' />
          </PaneCard>
        )}
      </Spin>

      {/* 历史记录 */}
      <PaneCard title='绩效趋势'>
        <AgGridCrudPage
          rowData={myPerformance}
          columnDefs={historyColumns}
          showToolbar={false}
          enableRowSelection={false}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          loading={loading}
        />
      </PaneCard>

      <Divider />

      {/* 排名 */}
      <PaneCard title='团队排名'>
        <AgGridCrudPage
          rowData={ranking}
          columnDefs={rankingColumns}
          showToolbar={false}
          enableRowSelection={false}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          loading={rankingLoading}
        />
      </PaneCard>
    </div>
  );
}

export default function PerformancePage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '绩效看板',
          children: <PerformancePageContent />,
        },
      ]}
    />
  );
}
