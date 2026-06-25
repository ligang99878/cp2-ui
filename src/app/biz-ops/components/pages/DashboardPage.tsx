import {
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  ThunderboltOutlined,
  FireOutlined,
  BarChartOutlined,
} from "@ant-design/icons";
import { Space, Spin, designTokens, AgGridCrudPage, CapsuleTabs, PaneCard } from "@pane/web-core";
import { Col, Divider, Progress, Radio, Row, Statistic, Tag } from 'antd';
import dayjs from "dayjs";
import React, { useState, useMemo } from "react";

import {
  MOCK_DASHBOARD_OVERVIEW,
  MOCK_TREND_7D,
  MOCK_TREND_30D,
  MOCK_WORKLOAD,
} from "../mock-data";

import styles from "./DashboardPage.module.css";
import type { ColDef, ICellRendererParams, ValueGetterParams } from '@pane/web-core';

// ─── 类型定义 ──────────────────────────────────────────────────────────────────

interface DashboardOverview {
  activeTasks: number;
  completedThisWeek: number;
  totalThisWeek: number;
  completionRate: number;
  onTimeRate: number;
  overdueTasks: number;
  avgProcessingHours: number;
  createdThisWeek: number;
}

interface TrendItem {
  date: string;
  created: number;
  completed: number;
  overdue: number;
}

interface WorkloadItem {
  userId: string;
  userName: string;
  taskType: string;
  activeCount: number;
  overdueCount: number;
}

/** 透视后每用户一行的工作负载行 */
interface WorkloadRow {
  userId: string;
  userName: string;
  /** 各 taskType 的 activeCount，键为 taskType */
  byType: Record<string, number>;
  totalActive: number;
  totalOverdue: number;
}

// ─── 工具函数 ──────────────────────────────────────────────────────────────────

/** 将扁平 workload 数组透视为每用户一行 */
function pivotWorkload(items: WorkloadItem[]): WorkloadRow[] {
  const map = new Map<string, WorkloadRow>();
  for (const item of items) {
    if (!map.has(item.userId)) {
      map.set(item.userId, {
        userId: item.userId,
        userName: item.userName,
        byType: {},
        totalActive: 0,
        totalOverdue: 0,
      });
    }
    const row = map.get(item.userId)!;
    row.byType[item.taskType] =
      (row.byType[item.taskType] ?? 0) + item.activeCount;
    row.totalActive += item.activeCount;
    row.totalOverdue += item.overdueCount;
  }
  return Array.from(map.values());
}

/** 收集所有出现过的 taskType 枚举值 */
function collectTaskTypes(items: WorkloadItem[]): string[] {
  const set = new Set<string>();
  for (const item of items) set.add(item.taskType);
  return Array.from(set).sort();
}

/** taskType 中文映射 */
const TASK_TYPE_LABEL: Record<string, string> = {
  ORDER: "订单任务",
  PRODUCTION: "生产任务",
  WAREHOUSE: "仓储任务",
  QUALITY: "质检任务",
};

function getTypeLabel(type: string): string {
  return TASK_TYPE_LABEL[type] ?? type;
}

// ─── 趋势图子组件 ──────────────────────────────────────────────────────────────

function TrendBarChart({ data }: { data: TrendItem[] }) {
  if (data.length === 0) {
    return (
      <div style={{ color: "#999", textAlign: "center", padding: "32px 0" }}>
        暂无趋势数据
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.created, d.completed, d.overdue)),
  );
  const MAX_HEIGHT = 120; // px，最高条的像素高度

  return (
    <div>
      <div className={styles.trendChart}>
        {data.map((item) => {
          const createdH = Math.round((item.created / maxVal) * MAX_HEIGHT);
          const completedH = Math.round((item.completed / maxVal) * MAX_HEIGHT);
          const overdueH = Math.round((item.overdue / maxVal) * MAX_HEIGHT);
          return (
            <div key={item.date} className={styles.trendDayColumn}>
              <div className={styles.trendBars}>
                <div className={styles.trendBarGroup}>
                  <div
                    className={`${styles.trendBar} ${styles.barCreated}`}
                    style={{ height: createdH }}
                    title={`新建: ${item.created}`}
                  />
                  <div
                    className={`${styles.trendBar} ${styles.barCompleted}`}
                    style={{ height: completedH }}
                    title={`完成: ${item.completed}`}
                  />
                  <div
                    className={`${styles.trendBar} ${styles.barOverdue}`}
                    style={{ height: overdueH }}
                    title={`逾期: ${item.overdue}`}
                  />
                </div>
              </div>
              <div className={styles.trendDayLabel}>
                {dayjs(item.date).format("MM/DD")}
              </div>
            </div>
          );
        })}
      </div>
      <div className={styles.trendLegend}>
        <span className={styles.legendItem}>
          <span className={`${styles.legendDot} ${styles.dotCreated}`} />
          新建
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendDot} ${styles.dotCompleted}`} />
          完成
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendDot} ${styles.dotOverdue}`} />
          逾期
        </span>
      </div>
    </div>
  );
}

// ─── 主组件 ────────────────────────────────────────────────────────────────────

export function DashboardPageContent() {
  // ─── State ────────────────────────────────────────────────────────────────
  const [overview] = useState<DashboardOverview>(MOCK_DASHBOARD_OVERVIEW);
  const [workload] = useState<WorkloadItem[]>(MOCK_WORKLOAD);
  const [trendDays, setTrendDays] = useState<7 | 30>(7);

  const trend = useMemo(
    () => (trendDays === 7 ? MOCK_TREND_7D : MOCK_TREND_30D),
    [trendDays],
  );

  const [overviewLoading] = useState(false);
  const [trendLoading] = useState(false);
  const [workloadLoading] = useState(false);

  // ─── 衍生数据 ─────────────────────────────────────────────────────────────

  const workloadRows = pivotWorkload(workload);
  const taskTypes = collectTaskTypes(workload);

  // ─── 工作负载表格列 ───────────────────────────────────────────────────────

  const workloadColumns: ColDef<WorkloadRow>[] = [
    {
      headerName: "用户",
      field: "userName",
      width: 120,
      pinned: "left" as const,
    },
    ...taskTypes.map((type) => ({
      headerName: getTypeLabel(type),
      valueGetter: (p: ValueGetterParams<WorkloadRow>) => p.data?.byType[type] ?? 0,
      width: 100,
      cellStyle: { textAlign: "center" } as const,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as WorkloadRow;
        const count = record.byType[type] ?? 0;
        if (count === 0) return <span style={{ color: "#ccc" }}>—</span>;
        return (
          <span className={count > 5 ? styles.cellWarning : undefined}>
            {count}
          </span>
        );
      },
    })),
    {
      headerName: "活跃合计",
      valueGetter: (p: ValueGetterParams<WorkloadRow>) => p.data?.totalActive,
      width: 90,
      cellStyle: { textAlign: "center" } as const,
      cellRenderer: (params: ICellRendererParams) => (
        <span className={params.value > 10 ? styles.cellWarning : undefined}>{params.value}</span>
      ),
    },
    {
      headerName: "逾期",
      valueGetter: (p: ValueGetterParams<WorkloadRow>) => p.data?.totalOverdue,
      width: 80,
      cellStyle: { textAlign: "center" } as const,
      cellRenderer: (params: ICellRendererParams) =>
        params.value > 0 ? (
          <Tag color="error">{params.value}</Tag>
        ) : (
          <span style={{ color: designTokens.supportSuccess }}>0</span>
        ),
    },
  ];

  // ─── 进度概览堆叠图数据（基于 overview） ──────────────────────────────────

  const totalTasks = overview
    ? overview.activeTasks + overview.completedThisWeek
    : 0;

  const activePercent =
    totalTasks > 0 ? Math.round((overview!.activeTasks / totalTasks) * 100) : 0;
  const completedPercent =
    totalTasks > 0
      ? Math.round((overview!.completedThisWeek / totalTasks) * 100)
      : 0;
  const overduePercent =
    totalTasks > 0
      ? Math.min(
          100,
          Math.round(((overview?.overdueTasks ?? 0) / totalTasks) * 100),
        )
      : 0;

  // ─── 渲染 ─────────────────────────────────────────────────────────────────

  return (
    <div className={styles.pageContainer}>
      {/* ── KPI 卡片行 ── */}
      <Spin spinning={overviewLoading}>
        <Row gutter={[16, 16]}>
          {/* 活跃任务 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <Statistic
                title="活跃任务"
                value={overview?.activeTasks ?? 0}
                prefix={
                  <FireOutlined className={styles.iconInteractive} />
                }
              />
            </PaneCard>
          </Col>

          {/* 完成率 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <div className={styles.kpiCardInner}>
                <span style={{ fontSize: designTokens.fontSizeHeading02, color: "#666" }}>
                  完成率
                </span>
                <Progress
                  type="circle"
                  size={80}
                  percent={Math.round(overview?.completionRate ?? 0)}
                  status={
                    (overview?.completionRate ?? 0) >= 80
                      ? "success"
                      : "normal"
                  }
                />
              </div>
            </PaneCard>
          </Col>

          {/* 准时率 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <div className={styles.kpiCardInner}>
                <span style={{ fontSize: designTokens.fontSizeHeading02, color: "#666" }}>
                  准时率
                </span>
                <Progress
                  type="circle"
                  size={80}
                  percent={Math.round(overview?.onTimeRate ?? 0)}
                  strokeColor={
                    (overview?.onTimeRate ?? 0) < 80
                      ? designTokens.supportError
                      : designTokens.supportSuccess
                  }
                />
              </div>
            </PaneCard>
          </Col>

          {/* 逾期任务 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <Statistic
                title="逾期任务"
                value={overview?.overdueTasks ?? 0}
                prefix={
                  <ExclamationCircleOutlined
                    className={styles.iconError}
                  />
                }
                styles={{
                  content: {
                    color:
                      (overview?.overdueTasks ?? 0) > 0
                        ? designTokens.supportError
                        : undefined,
                  },
                }}
              />
            </PaneCard>
          </Col>

          {/* 平均处理时长 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <Statistic
                title="平均处理时长"
                value={overview?.avgProcessingHours ?? 0}
                suffix="小时"
                precision={1}
                prefix={
                  <ClockCircleOutlined className={styles.iconPurple} />
                }
              />
            </PaneCard>
          </Col>

          {/* 本周新建 / 完成 */}
          <Col xs={24} sm={12} md={8} lg={4}>
            <PaneCard className={styles.kpiCard} size="small">
              <div className={styles.dualStatRow}>
                <div className={styles.dualStatItem}>
                  <Statistic
                    title="本周新建"
                    value={overview?.createdThisWeek ?? 0}
                    prefix={
                      <BarChartOutlined
                        className={styles.iconInteractive}
                      />
                    }
                    styles={{ content: { fontSize: 22 } }}
                  />
                </div>
                <div className={styles.dualStatItem}>
                  <Statistic
                    title="本周完成"
                    value={overview?.completedThisWeek ?? 0}
                    prefix={
                      <CheckCircleOutlined
                        className={styles.iconSuccess}
                      />
                    }
                    styles={{ content: { fontSize: 22 } }}
                  />
                </div>
              </div>
            </PaneCard>
          </Col>
        </Row>
      </Spin>

      {/* ── 进度分布 ── */}
      <Row gutter={16}>
        {/* 左：完成率环形图 */}
        <Col xs={24} md={12}>
          <PaneCard title="本周任务完成概览" size="small">
            <Spin spinning={overviewLoading}>
              <Space orientation="vertical" style={{ width: "100%" }}>
                <Row justify="space-around" align="middle">
                  <Col>
                    <Progress
                      type="circle"
                      size={120}
                      percent={Math.round(
                        overview?.completionRate ?? 0,
                      )}
                      format={(p) => `${p ?? 0}%\n完成率`}
                    />
                  </Col>
                  <Col>
                    <Progress
                      type="circle"
                      size={120}
                      percent={Math.round(overview?.onTimeRate ?? 0)}
                      strokeColor={
                        (overview?.onTimeRate ?? 0) < 80
                          ? designTokens.supportError
                          : designTokens.supportSuccess
                      }
                      format={(p) => `${p ?? 0}%\n准时率`}
                    />
                  </Col>
                </Row>
                <Row
                  gutter={16}
                  style={{ marginTop: designTokens.spacing05 }}
                >
                  <Col span={8} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: designTokens.fontSizeCaption, color: "#666" }}>
                      活跃任务
                    </div>
                    <div
                      style={{
                        fontSize: designTokens.fontSizeHeading04,
                        fontWeight: 600,
                        color: designTokens.interactive,
                      }}
                    >
                      {overview?.activeTasks ?? 0}
                    </div>
                  </Col>
                  <Col span={8} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: designTokens.fontSizeCaption, color: "#666" }}>
                      本周完成
                    </div>
                    <div
                      style={{
                        fontSize: designTokens.fontSizeHeading04,
                        fontWeight: 600,
                        color: designTokens.supportSuccess,
                      }}
                    >
                      {overview?.completedThisWeek ?? 0}
                    </div>
                  </Col>
                  <Col span={8} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: designTokens.fontSizeCaption, color: "#666" }}>
                      逾期任务
                    </div>
                    <div
                      style={{
                        fontSize: designTokens.fontSizeHeading04,
                        fontWeight: 600,
                        color:
                          (overview?.overdueTasks ?? 0) > 0
                            ? designTokens.supportError
                            : designTokens.supportSuccess,
                      }}
                    >
                      {overview?.overdueTasks ?? 0}
                    </div>
                  </Col>
                </Row>
              </Space>
            </Spin>
          </PaneCard>
        </Col>

        {/* 右：任务状态分布堆叠条形图 */}
        <Col xs={24} md={12}>
          <PaneCard title="任务状态分布" size="small">
            <Spin spinning={overviewLoading}>
              <div className={styles.stackedBarWrapper}>
                <div className={styles.stackedBarRow}>
                  <div className={styles.stackedBarLabel}>
                    <span>活跃任务</span>
                    <span>{overview?.activeTasks ?? 0} 件</span>
                  </div>
                  <div className={styles.stackedBar}>
                    <div
                      className={`${styles.stackedSegment} ${styles.segmentActive}`}
                      style={{ width: `${activePercent}%` }}
                    />
                  </div>
                </div>

                <div className={styles.stackedBarRow}>
                  <div className={styles.stackedBarLabel}>
                    <span>本周完成</span>
                    <span>{overview?.completedThisWeek ?? 0} 件</span>
                  </div>
                  <div className={styles.stackedBar}>
                    <div
                      className={`${styles.stackedSegment} ${styles.segmentCompleted}`}
                      style={{ width: `${completedPercent}%` }}
                    />
                  </div>
                </div>

                <div className={styles.stackedBarRow}>
                  <div className={styles.stackedBarLabel}>
                    <span>逾期任务</span>
                    <span>{overview?.overdueTasks ?? 0} 件</span>
                  </div>
                  <div className={styles.stackedBar}>
                    <div
                      className={`${styles.stackedSegment} ${styles.segmentOverdue}`}
                      style={{ width: `${overduePercent}%` }}
                    />
                  </div>
                </div>

                <div className={styles.stackedBarRow}>
                  <div className={styles.stackedBarLabel}>
                    <span>完成率</span>
                    <span>
                      {Math.round(overview?.completionRate ?? 0)}%
                    </span>
                  </div>
                  <Progress
                    percent={Math.round(overview?.completionRate ?? 0)}
                    size="small"
                    status={
                      (overview?.completionRate ?? 0) >= 80
                        ? "success"
                        : "normal"
                    }
                    showInfo={false}
                  />
                </div>

                <div className={styles.stackedBarRow}>
                  <div className={styles.stackedBarLabel}>
                    <span>准时率</span>
                    <span>
                      {Math.round(overview?.onTimeRate ?? 0)}%
                    </span>
                  </div>
                  <Progress
                    percent={Math.round(overview?.onTimeRate ?? 0)}
                    size="small"
                    strokeColor={
                      (overview?.onTimeRate ?? 0) < 80
                        ? designTokens.supportError
                        : designTokens.supportSuccess
                    }
                    showInfo={false}
                  />
                </div>
              </div>
            </Spin>
          </PaneCard>
        </Col>
      </Row>

      {/* ── 趋势图 ── */}
      <PaneCard
        size="small"
        title={
          <div className={styles.trendHeader}>
            <span>任务趋势</span>
            <Radio.Group
              size="small"
              value={trendDays}
              onChange={(e) => setTrendDays(e.target.value as 7 | 30)}
            >
              <Radio.Button value={7}>近 7 日</Radio.Button>
              <Radio.Button value={30}>近 30 日</Radio.Button>
            </Radio.Group>
          </div>
        }
      >
        <Spin spinning={trendLoading}>
          <TrendBarChart data={trend} />
        </Spin>
      </PaneCard>

      <Divider />

      {/* ── 团队负载矩阵 ── */}
      <PaneCard title="团队负载矩阵" size="small">
        <AgGridCrudPage
          rowData={workloadRows}
          columnDefs={workloadColumns}
          showToolbar={false}
          enableRowSelection={false}
          getRowId={(params) => String(params.data.userId)}
          autoHeight
          loading={workloadLoading}
          overlayNoRowsTemplate="暂无负载数据"
        />
      </PaneCard>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: "main",
          label: "管理仪表盘",
          children: <DashboardPageContent />,
        },
      ]}
    />
  );
}
