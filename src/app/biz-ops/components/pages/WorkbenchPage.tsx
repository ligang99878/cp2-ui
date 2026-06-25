import {
  ClockCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  UserSwitchOutlined,
  ReloadOutlined,
  UnorderedListOutlined,
  AppstoreOutlined,
  FieldTimeOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { Space, Spin, Tag, designTokens, AgGridCrudPage, PaneCard } from '@pane/web-core';
import { Row, Col, Statistic, Button, Select, Drawer, Timeline, Descriptions, App, Tooltip, Progress, Alert, Tabs } from 'antd';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import React, { useState, useCallback, useMemo } from 'react';

import { MOCK_TASKS, MOCK_STATISTICS } from '../mock-data';

import TaskProgressSteps from '../TaskProgressSteps';
import SlaGauge from '../SlaGauge';
import KanbanBoard from '../KanbanBoard';
import TimelineView from '../TimelineView';
import OrderProgressView from '../OrderProgressView';

import styles from './WorkbenchPage.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';


void import('dayjs/locale/zh-cn').then(() => { dayjs.locale('zh-cn'); });
dayjs.extend(relativeTime);


// ─── 类型定义 ─────────────────────────────────────────────────────────

interface TaskStatistics {
  pending: number;
  inProgress: number;
  overdueToday: number;
  completedThisWeek: number;
}

interface TimelineEntry {
  id: string;
  action: string;
  actorId?: string;
  actorName?: string;
  detail?: Record<string, unknown>;
  createdAt: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  taskType: string;
  status: string;
  priority: string;
  assigneeId?: string;
  sourceModule: string;
  sourceRef?: string;
  sourceLabel?: string;
  dueAt: string;
  isOverdue: boolean;
  claimedAt?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  template?: { name: string; code: string };
  timeline?: TimelineEntry[];
}

// ─── 常量映射 ─────────────────────────────────────────────────────────

const STATUS_COLOR_MAP: Record<string, string> = {
  PENDING: 'default',
  CLAIMED: 'processing',
  IN_PROGRESS: 'blue',
  COMPLETED: 'success',
  OVERDUE: 'error',
  CANCELLED: 'default',
};

const STATUS_LABEL_MAP: Record<string, string> = {
  PENDING: '待认领',
  CLAIMED: '已认领',
  IN_PROGRESS: '进行中',
  COMPLETED: '已完成',
  OVERDUE: '已逾期',
  CANCELLED: '已取消',
};

const PRIORITY_COLOR_MAP: Record<string, string> = {
  URGENT: 'red',
  HIGH: 'orange',
  NORMAL: 'blue',
  LOW: 'default',
};

const PRIORITY_LABEL_MAP: Record<string, string> = {
  URGENT: '紧急',
  HIGH: '高',
  NORMAL: '普通',
  LOW: '低',
};

const TASK_TYPE_LABEL_MAP: Record<string, string> = {
  ORDER: '订单',
  PRODUCTION: '生产',
  WAREHOUSE: '仓储',
  QUALITY: '质检',
};

const TIMELINE_ACTION_LABEL_MAP: Record<string, string> = {
  CREATED: '创建任务',
  CLAIMED: '认领任务',
  STARTED: '开始处理',
  COMPLETED: '完成任务',
  DELEGATED: '转派任务',
  ESCALATED: '升级任务',
  OVERDUE: '任务逾期',
  COMMENT: '添加备注',
};

const TIMELINE_COLOR_MAP: Record<string, string> = {
  CREATED: 'gray',
  CLAIMED: 'blue',
  STARTED: 'blue',
  COMPLETED: 'green',
  DELEGATED: 'orange',
  ESCALATED: 'red',
  OVERDUE: 'red',
  COMMENT: 'gray',
};

interface TaskListResponse {
  data: Task[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

// ─── 组件 ──────────────────────────────────────────────────────────────

 
export function WorkbenchPageContent() {
  const { message } = App.useApp();

  // 状态
  const [statistics] = useState<TaskStatistics>(MOCK_STATISTICS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filters, setFilters] = useState<{
    status?: string;
    taskType?: string;
    priority?: string;
  }>({});
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban' | 'timeline' | 'orderProgress'>('table');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [selectedRows, setSelectedRows] = useState<Task[]>([]);

  // 客户端过滤 + 分页
  const filteredTasks = useMemo(() => {
    let result = MOCK_TASKS as Task[];
    if (filters.status) result = result.filter((t) => t.status === filters.status);
    if (filters.taskType) result = result.filter((t) => t.taskType === filters.taskType);
    if (filters.priority) result = result.filter((t) => t.priority === filters.priority);
    return result;
  }, [filters]);

  const total = filteredTasks.length;
  const tasks = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredTasks.slice(start, start + pageSize);
  }, [filteredTasks, page, pageSize]);

  // ─── 数据加载（Mock：静态数据，无需异步请求） ──────────────────────

  const loadTaskDetail = useCallback(
    (taskId: string) => {
      const found = (MOCK_TASKS as Task[]).find((t) => t.id === taskId) ?? null;
      setSelectedTask(found);
      setDrawerOpen(true);
    },
    [],
  );

  // ─── 操作（Mock：仅显示提示，无后端交互） ─────────────────────────

  const handleAction = useCallback(
    (action: 'claim' | 'start' | 'complete', _taskId: string) => {
      message.success(
        action === 'claim' ? '认领成功（演示）' : action === 'start' ? '已开始处理（演示）' : '已完成（演示）',
      );
    },
    [message],
  );

  const handleRefresh = useCallback(() => {
    message.info('数据已刷新（Mock 模式）');
  }, [message]);

  // 看板状态转换处理
  const handleKanbanStatusChange = useCallback(
    async (taskId: string, newStatus: string) => {
      const actionMap: Record<string, 'claim' | 'start' | 'complete'> = {
        CLAIMED: 'claim',
        IN_PROGRESS: 'start',
        COMPLETED: 'complete',
      };
      const action = actionMap[newStatus];
      if (!action) return;
      handleAction(action, taskId);
    },
    [handleAction],
  );

  const getRowClassName = (record: Task): string => {
    if (record.status === 'COMPLETED') return '';
    const due = dayjs(record.dueAt);
    const now = dayjs();
    if (record.isOverdue || due.isBefore(now)) return styles.riskOverdue ?? '';
    const diffHours = due.diff(now, 'hour');
    if (diffHours < 4) return styles.riskWarning ?? '';
    return styles.riskNormal ?? '';
  };

  const handleBatchClaim = useCallback(() => {
    message.success(`批量认领 ${selectedRows.length} 项成功（演示）`);
    setSelectedRowKeys([]);
    setSelectedRows([]);
  }, [selectedRows.length, message]);

  const handleBatchPriority = useCallback(
    (priority: string) => {
      message.info(`批量设置优先级功能开发中（目标: ${PRIORITY_LABEL_MAP[priority] ?? priority}）`);
    },
    [message],
  );

  // ─── 渲染：到期时间 ───────────────────────────────────────────────

  const renderDueAt = (dueAt: string, record: Task) => {
    const due = dayjs(dueAt);
    const now = dayjs();

    if (record.status === 'COMPLETED') {
      return <span className={styles.dueDatePlaceholder}>{due.format('MM-DD HH:mm')}</span>;
    }

    if (record.isOverdue || due.isBefore(now)) {
      const hours = now.diff(due, 'hour');
      return (
        <span className={styles.overdueBadge}>
          <ExclamationCircleOutlined style={{ marginRight: designTokens.spacing02 }} />
          已逾期 {hours}h
        </span>
      );
    }

    const diffHours = due.diff(now, 'hour');
    const diffMinutes = due.diff(now, 'minute') % 60;

    if (diffHours < 4) {
      return (
        <span className={`${styles.urgentDueBadge} ${styles.pulseWarning}`}>
          剩余 {diffHours}h {diffMinutes}m
        </span>
      );
    }

    const diffDays = due.diff(now, 'day');
    return (
      <span className={styles.normalDueBadge}>
        剩余 {diffDays}d {diffHours % 24}h
      </span>
    );
  };

  // ─── 表格列 ────────────────────────────────────────────────────────

  const columns: ColDef<Task>[] = [
    {
      headerName: '任务标题',
      field: 'title',
      width: 280,
      cellRenderer: (params: ICellRendererParams) => (
        <a onClick={() => loadTaskDetail((params.data as Task).id)}>{params.value}</a>
      ),
    },
    {
      headerName: '状态',
      field: 'status',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (
        <Tag color={STATUS_COLOR_MAP[params.value] ?? 'default'}>
          {STATUS_LABEL_MAP[params.value] ?? params.value}
        </Tag>
      ),
    },
    {
      headerName: '进度',
      field: 'status',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as Task;
        const progressMap: Record<string, number> = {
          PENDING: 0,
          CLAIMED: 25,
          IN_PROGRESS: 60,
          COMPLETED: 100,
          CANCELLED: 0,
        };
        const percent = progressMap[params.value] ?? 0;
        const isOverdue = record.isOverdue;
        let strokeColor = '#52c41a';
        if (isOverdue) strokeColor = '#ff4d4f';
        else if (percent <= 25) strokeColor = '#d9d9d9';
        else if (percent < 60) strokeColor = '#1890ff';

        return <Progress percent={percent} size="small" strokeColor={strokeColor} />;
      },
    },
    {
      headerName: '优先级',
      field: 'priority',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => (
        <Tag color={PRIORITY_COLOR_MAP[params.value] ?? 'default'}>
          {PRIORITY_LABEL_MAP[params.value] ?? params.value}
        </Tag>
      ),
    },
    {
      headerName: '类型',
      field: 'taskType',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => TASK_TYPE_LABEL_MAP[params.value] ?? params.value,
    },
    {
      headerName: '来源',
      field: 'sourceLabel',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => params.value ?? (params.data as Task).sourceModule,
    },
    {
      headerName: '截止时间',
      field: 'dueAt',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => renderDueAt(params.value, params.data as Task),
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => dayjs(params.value).format('MM-DD HH:mm'),
    },
    {
      headerName: '操作',
      width: 120,
      pinned: 'right',
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as Task;
        const btns: React.ReactNode[] = [];

        if (record.status === 'PENDING') {
          btns.push(
            <Button
              key="claim"
              type="link"
              size="small"
              loading={actionLoading}
              onClick={(e) => {
                e.stopPropagation();
                void handleAction('claim', record.id);
              }}
            >
              认领
            </Button>,
          );
        }

        if (record.status === 'CLAIMED') {
          btns.push(
            <Button
              key="start"
              type="link"
              size="small"
              loading={actionLoading}
              onClick={(e) => {
                e.stopPropagation();
                void handleAction('start', record.id);
              }}
            >
              开始
            </Button>,
          );
        }

        if (record.status === 'IN_PROGRESS') {
          btns.push(
            <Button
              key="complete"
              type="link"
              size="small"
              loading={actionLoading}
              onClick={(e) => {
                e.stopPropagation();
                void handleAction('complete', record.id);
              }}
            >
              完成
            </Button>,
          );
        }

        return <Space size={0}>{btns}</Space>;
      },
    },
  ];

  // ─── 渲染 ──────────────────────────────────────────────────────────

  return (
    <div className={styles.pageContainer}>
      {/* 统计卡片 */}
      <Row gutter={16}>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={false}>
              <Statistic
                title="待处理"
                value={statistics.pending}
                prefix={<ClockCircleOutlined className={styles.iconInteractive} />}
                styles={{ content: { color: designTokens.blue60 } }}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={false}>
              <Statistic
                title="进行中"
                value={statistics.inProgress}
                prefix={<PlayCircleOutlined className={styles.iconPurple} />}
                styles={{ content: { color: designTokens.supportInfoBg } }}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={false}>
              <Statistic
                title="今日逾期"
                value={statistics.overdueToday}
                prefix={<ExclamationCircleOutlined className={styles.iconError} />}
                styles={{ content: { color: designTokens.supportError } }}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={false}>
              <Statistic
                title="本周完成"
                value={statistics.completedThisWeek}
                prefix={<CheckCircleOutlined className={styles.iconSuccess} />}
                styles={{ content: { color: designTokens.supportSuccess } }}
              />
            </Spin>
          </PaneCard>
        </Col>
      </Row>

      {/* 筛选栏 */}
      <PaneCard size="small">
        <Space wrap>
          <Select
            className={styles.filterSelect}
            placeholder="状态筛选"
            allowClear
            value={filters.status}
            onChange={(val) => {
              setFilters((prev) => ({ ...prev, status: val }));
              setPage(1);
            }}
            options={Object.entries(STATUS_LABEL_MAP).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Select
            className={styles.filterSelect}
            placeholder="类型筛选"
            allowClear
            value={filters.taskType}
            onChange={(val) => {
              setFilters((prev) => ({ ...prev, taskType: val }));
              setPage(1);
            }}
            options={Object.entries(TASK_TYPE_LABEL_MAP).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Select
            className={styles.filterSelect}
            placeholder="优先级筛选"
            allowClear
            value={filters.priority}
            onChange={(val) => {
              setFilters((prev) => ({ ...prev, priority: val }));
              setPage(1);
            }}
            options={Object.entries(PRIORITY_LABEL_MAP).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
            刷新
          </Button>
        </Space>
      </PaneCard>

      {/* 视图切换 Tabs（标签页） */}
      <Tabs
        activeKey={viewMode}
        onChange={(key) => setViewMode(key as 'table' | 'kanban' | 'timeline' | 'orderProgress')}
        style={{ marginBottom: -16 }}
        items={[
          { key: 'table', label: '表格视图', icon: <UnorderedListOutlined /> },
          { key: 'kanban', label: '看板视图', icon: <AppstoreOutlined /> },
          { key: 'timeline', label: '时间线', icon: <FieldTimeOutlined /> },
          { key: 'orderProgress', label: '订单进度', icon: <ShoppingCartOutlined /> },
        ]}
      />

      {/* 任务列表 / 看板 / 时间线 */}
      {viewMode === 'kanban' && (
        <KanbanBoard
          tasks={tasks}
          loading={false}
          onTaskClick={(task) => void loadTaskDetail(task.id)}
          onStatusChange={handleKanbanStatusChange}
        />
      )}
      {viewMode === 'table' && (
        <PaneCard>
          {selectedRowKeys.length > 0 && (
            <Alert
              type="info"
              showIcon={false}
              message={
                <Space>
                  <span>已选择 {selectedRowKeys.length} 项</span>
                  <Button
                    type="primary"
                    size="small"
                    loading={actionLoading}
                    onClick={() => void handleBatchClaim()}
                  >
                    批量认领
                  </Button>
                  <Button size="small" onClick={() => message.info('批量转派功能开发中')}>
                    批量转派
                  </Button>
                  <Select
                    size="small"
                    placeholder="设置优先级"
                    style={{ width: 120 }}
                    onChange={handleBatchPriority}
                    options={Object.entries(PRIORITY_LABEL_MAP).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                  />
                </Space>
              }
              className={styles.batchActionBar}
            />
          )}
          <AgGridCrudPage
  rowData={tasks}
  columnDefs={columns}
  showToolbar={false}
  enableRowSelection={false}
  getRowId={(params) => String(params.data.id)}
  autoHeight
  loading={false}
/>
        </PaneCard>
      )}
      {viewMode === 'timeline' && (
        <TimelineView
          tasks={tasks}
          loading={false}
          onTaskClick={(task) => void loadTaskDetail(task.id)}
        />
      )}
      {viewMode === 'orderProgress' && <OrderProgressView />}

      {/* 详情抽屉 */}
      <Drawer
        title={selectedTask?.title ?? '任务详情'}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        size={730}
        extra={
          selectedTask && (
            <Space>
              {selectedTask.status === 'PENDING' && (
                <Button
                  type="primary"
                  loading={actionLoading}
                  onClick={() => void handleAction('claim', selectedTask.id)}
                >
                  认领
                </Button>
              )}
              {selectedTask.status === 'CLAIMED' && (
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  loading={actionLoading}
                  onClick={() => void handleAction('start', selectedTask.id)}
                >
                  开始处理
                </Button>
              )}
              {selectedTask.status === 'IN_PROGRESS' && (
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={actionLoading}
                  onClick={() => void handleAction('complete', selectedTask.id)}
                >
                  完成
                </Button>
              )}
            </Space>
          )
        }
      >
        {selectedTask && (
          <div className={styles.drawerContent}>
            {/* 阶段进度条 + SLA 仪表盘 */}
            <div className={styles.progressRow}>
              <div className={styles.progressStepsWrap}>
                <TaskProgressSteps
                  status={selectedTask.status}
                  createdAt={selectedTask.createdAt}
                  claimedAt={selectedTask.claimedAt}
                  startedAt={selectedTask.startedAt}
                  completedAt={selectedTask.completedAt}
                  isOverdue={selectedTask.isOverdue}
                />
              </div>
              <SlaGauge
                dueAt={selectedTask.dueAt}
                createdAt={selectedTask.createdAt}
                status={selectedTask.status}
                isOverdue={selectedTask.isOverdue}
              />
            </div>

            {/* 基本信息 */}
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label="状态">
                <Tag color={STATUS_COLOR_MAP[selectedTask.status] ?? 'default'}>
                  {STATUS_LABEL_MAP[selectedTask.status] ?? selectedTask.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="优先级">
                <Tag color={PRIORITY_COLOR_MAP[selectedTask.priority] ?? 'default'}>
                  {PRIORITY_LABEL_MAP[selectedTask.priority] ?? selectedTask.priority}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="类型">
                {TASK_TYPE_LABEL_MAP[selectedTask.taskType] ?? selectedTask.taskType}
              </Descriptions.Item>
              <Descriptions.Item label="来源模块">
                {selectedTask.sourceModule}
              </Descriptions.Item>
              {selectedTask.sourceLabel && (
                <Descriptions.Item label="来源单据" span={2}>
                  {selectedTask.sourceLabel}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="截止时间" span={2}>
                {renderDueAt(selectedTask.dueAt, selectedTask)}
              </Descriptions.Item>
              {selectedTask.template && (
                <Descriptions.Item label="任务模板" span={2}>
                  {selectedTask.template.name}
                </Descriptions.Item>
              )}
              {selectedTask.description && (
                <Descriptions.Item label="描述" span={2}>
                  {selectedTask.description}
                </Descriptions.Item>
              )}
            </Descriptions>

            {/* 时间轴（增强：阶段耗时标签） */}
            {selectedTask.timeline && selectedTask.timeline.length > 0 && (
              <div>
                <h4 className={styles.timelineTitle}>操作历史</h4>
                <Timeline
                  items={selectedTask.timeline.map((entry, idx) => {
                    const nextEntry = selectedTask.timeline?.[idx + 1];
                    let durationLabel: string | null = null;
                    if (nextEntry) {
                      const diffMin = dayjs(nextEntry.createdAt).diff(dayjs(entry.createdAt), 'minute');
                      if (diffMin < 1) durationLabel = '1分钟';
                      else if (diffMin < 60) durationLabel = `${diffMin}分钟`;
                      else if (diffMin < 1440) {
                        const h = Math.floor(diffMin / 60);
                        const m = diffMin % 60;
                        durationLabel = m > 0 ? `${h}小时${m}分` : `${h}小时`;
                      } else {
                        const d = Math.floor(diffMin / 1440);
                        const rh = Math.floor((diffMin % 1440) / 60);
                        durationLabel = rh > 0 ? `${d}天${rh}小时` : `${d}天`;
                      }
                    }

                    return {
                      color: TIMELINE_COLOR_MAP[entry.action] ?? 'gray',
                      children: (
                        <div>
                          <div className={styles.timelineAction}>
                            {TIMELINE_ACTION_LABEL_MAP[entry.action] ?? entry.action}
                            {entry.actorName && (
                              <span className={styles.timelineActor}>
                                <UserSwitchOutlined className={styles.timelineActorIcon} />
                                {entry.actorName}
                              </span>
                            )}
                            {durationLabel && (
                              <Tag
                                className={styles.durationTag}
                                color="default"
                              >
                                {durationLabel}
                              </Tag>
                            )}
                          </div>
                          <div className={styles.timelineTime}>
                            {dayjs(entry.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                          </div>
                        </div>
                      ),
                    };
                  })}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

export default function WorkbenchPage() {
  return <WorkbenchPageContent />;
}
