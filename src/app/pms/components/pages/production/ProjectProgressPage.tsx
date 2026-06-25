import {
  SearchOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FundProjectionScreenOutlined,
  ProjectOutlined,
  FlagOutlined
} from '@ant-design/icons';
import { Space, Tag, designTokens, AgGridCrudPage, CapsuleTabs, PaneCard } from '@pane/web-core';
import { Button, Input, Select, Row, Col, Statistic, Progress, Drawer, Steps, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './ProjectProgressPage.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

// ── 类型定义 ──
interface Task {
  id: string;
  headerName: string;
  assignee: string;
  status: 'completed' | 'in-progress' | 'pending';
}

interface Milestone {
  id: string;
  headerName: string;
  description: string;
  dueDate: string;
  status: 'completed' | 'in-progress' | 'pending';
  tasks: Task[];
}

interface ProjectItem {
  id: string;
  name: string;
  manager: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: 'completed' | 'in-progress' | 'at-risk' | 'pending';
  milestones: Milestone[];
}

// ── 常量 ──
const STATUS_MAP: Record<string, { color: string; text: string }> = {
  completed: { color: 'green', text: '已完成' },
  'in-progress': { color: 'blue', text: '进行中' },
  'at-risk': { color: 'red', text: '有风险' },
  pending: { color: 'default', text: '未开始' }
};

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'completed', label: '已完成' },
  { value: 'in-progress', label: '进行中' },
  { value: 'at-risk', label: '有风险' },
  { value: 'pending', label: '未开始' }
];

// ── 示例数据 ──
const MOCK_PROJECTS: ProjectItem[] = [
  {
    id: 'PMS-001',
    name: '智能排产系统 v2.0',
    manager: '张工',
    startDate: '2026-03-01',
    endDate: '2026-08-31',
    progress: 65,
    status: 'in-progress',
    milestones: [
      {
        id: 'M1',
        headerName: '需求评审',
        description: '完成产品需求文档和技术评审',
        dueDate: '2026-03-15',
        status: 'completed',
        tasks: [
          {
            id: 'T1',
            headerName: '需求调研',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T2',
            headerName: 'PRD 编写',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T3',
            headerName: '技术评审',
            assignee: '张工',
            status: 'completed'
          }
        ]
      },
      {
        id: 'M2',
        headerName: '核心算法开发',
        description: '排产优化算法实现与单元测试',
        dueDate: '2026-05-30',
        status: 'completed',
        tasks: [
          {
            id: 'T4',
            headerName: '算法设计',
            assignee: '王工',
            status: 'completed'
          },
          {
            id: 'T5',
            headerName: '核心编码',
            assignee: '王工',
            status: 'completed'
          },
          {
            id: 'T6',
            headerName: '单元测试',
            assignee: '赵工',
            status: 'completed'
          }
        ]
      },
      {
        id: 'M3',
        headerName: '前端集成',
        description: '排产看板与前端页面集成',
        dueDate: '2026-07-15',
        status: 'in-progress',
        tasks: [
          {
            id: 'T7',
            headerName: 'API 对接',
            assignee: '陈工',
            status: 'completed'
          },
          {
            id: 'T8',
            headerName: '看板页面开发',
            assignee: '刘工',
            status: 'in-progress'
          },
          {
            id: 'T9',
            headerName: '集成测试',
            assignee: '赵工',
            status: 'pending'
          }
        ]
      },
      {
        id: 'M4',
        headerName: 'UAT 与上线',
        description: '用户验收测试和生产环境部署',
        dueDate: '2026-08-31',
        status: 'pending',
        tasks: [
          {
            id: 'T10',
            headerName: 'UAT 测试',
            assignee: '李PM',
            status: 'pending'
          },
          {
            id: 'T11',
            headerName: 'Bug 修复',
            assignee: '张工',
            status: 'pending'
          },
          {
            id: 'T12',
            headerName: '上线部署',
            assignee: '运维',
            status: 'pending'
          }
        ]
      }
    ]
  },
  {
    id: 'PMS-002',
    name: '委外加工模块',
    manager: '王工',
    startDate: '2026-01-15',
    endDate: '2026-05-31',
    progress: 100,
    status: 'completed',
    milestones: [
      {
        id: 'M5',
        headerName: '需求与设计',
        description: '委外加工业务流程设计',
        dueDate: '2026-02-15',
        status: 'completed',
        tasks: [
          {
            id: 'T13',
            headerName: '流程梳理',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T14',
            headerName: '原型设计',
            assignee: '设计',
            status: 'completed'
          }
        ]
      },
      {
        id: 'M6',
        headerName: '开发与测试',
        description: '委外订单 CRUD + BOM 聚合',
        dueDate: '2026-04-30',
        status: 'completed',
        tasks: [
          {
            id: 'T15',
            headerName: '后端 API',
            assignee: '王工',
            status: 'completed'
          },
          {
            id: 'T16',
            headerName: '前端页面',
            assignee: '陈工',
            status: 'completed'
          },
          {
            id: 'T17',
            headerName: '集成测试',
            assignee: '赵工',
            status: 'completed'
          }
        ]
      },
      {
        id: 'M7',
        headerName: '上线交付',
        description: '部署上线并交付业务方',
        dueDate: '2026-05-31',
        status: 'completed',
        tasks: [
          {
            id: 'T18',
            headerName: 'UAT',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T19',
            headerName: '上线',
            assignee: '运维',
            status: 'completed'
          }
        ]
      }
    ]
  },
  {
    id: 'PMS-003',
    name: '质量管理系统',
    manager: '赵工',
    startDate: '2026-04-01',
    endDate: '2026-09-30',
    progress: 30,
    status: 'at-risk',
    milestones: [
      {
        id: 'M8',
        headerName: '需求分析',
        description: '质检标准与流程定义',
        dueDate: '2026-04-30',
        status: 'completed',
        tasks: [
          {
            id: 'T20',
            headerName: '业务调研',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T21',
            headerName: '需求文档',
            assignee: '李PM',
            status: 'completed'
          }
        ]
      },
      {
        id: 'M9',
        headerName: '核心模块开发',
        description: '检验标准 + 检验记录 + 不合格品处理',
        dueDate: '2026-07-31',
        status: 'in-progress',
        tasks: [
          {
            id: 'T22',
            headerName: '检验标准 API',
            assignee: '赵工',
            status: 'completed'
          },
          {
            id: 'T23',
            headerName: '检验记录页面',
            assignee: '刘工',
            status: 'in-progress'
          },
          {
            id: 'T24',
            headerName: '不合格品流程',
            assignee: '王工',
            status: 'pending'
          },
          {
            id: 'T25',
            headerName: '统计报表',
            assignee: '陈工',
            status: 'pending'
          }
        ]
      },
      {
        id: 'M10',
        headerName: '集成与上线',
        description: '与生产模块集成并上线',
        dueDate: '2026-09-30',
        status: 'pending',
        tasks: [
          {
            id: 'T26',
            headerName: '集成测试',
            assignee: '赵工',
            status: 'pending'
          },
          { id: 'T27', headerName: 'UAT', assignee: '李PM', status: 'pending' },
          {
            id: 'T28',
            headerName: '上线部署',
            assignee: '运维',
            status: 'pending'
          }
        ]
      }
    ]
  },
  {
    id: 'PMS-004',
    name: '仓储盘点优化',
    manager: '陈工',
    startDate: '2026-06-01',
    endDate: '2026-10-31',
    progress: 10,
    status: 'in-progress',
    milestones: [
      {
        id: 'M11',
        headerName: '方案设计',
        description: '盘点方案与系统流程设计',
        dueDate: '2026-06-30',
        status: 'in-progress',
        tasks: [
          {
            id: 'T29',
            headerName: '盘点流程调研',
            assignee: '李PM',
            status: 'completed'
          },
          {
            id: 'T30',
            headerName: '方案评审',
            assignee: '陈工',
            status: 'in-progress'
          }
        ]
      },
      {
        id: 'M12',
        headerName: '开发实施',
        description: '盘点功能开发与测试',
        dueDate: '2026-09-30',
        status: 'pending',
        tasks: [
          {
            id: 'T31',
            headerName: '后端开发',
            assignee: '陈工',
            status: 'pending'
          },
          {
            id: 'T32',
            headerName: '前端开发',
            assignee: '刘工',
            status: 'pending'
          },
          {
            id: 'T33',
            headerName: '测试',
            assignee: '赵工',
            status: 'pending'
          }
        ]
      },
      {
        id: 'M13',
        headerName: '上线验收',
        description: '上线并进行验收',
        dueDate: '2026-10-31',
        status: 'pending',
        tasks: [
          {
            id: 'T34',
            headerName: '上线部署',
            assignee: '运维',
            status: 'pending'
          },
          {
            id: 'T35',
            headerName: '验收',
            assignee: '李PM',
            status: 'pending'
          }
        ]
      }
    ]
  },
  {
    id: 'PMS-005',
    name: 'BI 看板 2.0 升级',
    manager: '刘工',
    startDate: '2026-07-01',
    endDate: '2026-12-31',
    progress: 0,
    status: 'pending',
    milestones: [
      {
        id: 'M14',
        headerName: '需求收集',
        description: '收集各部门 BI 需求',
        dueDate: '2026-07-31',
        status: 'pending',
        tasks: [
          {
            id: 'T36',
            headerName: '需求访谈',
            assignee: '李PM',
            status: 'pending'
          },
          {
            id: 'T37',
            headerName: '需求文档',
            assignee: '李PM',
            status: 'pending'
          }
        ]
      },
      {
        id: 'M15',
        headerName: '开发与交付',
        description: '看板开发与交付',
        dueDate: '2026-12-31',
        status: 'pending',
        tasks: [
          {
            id: 'T38',
            headerName: '后端服务',
            assignee: '刘工',
            status: 'pending'
          },
          {
            id: 'T39',
            headerName: '前端看板',
            assignee: '陈工',
            status: 'pending'
          },
          {
            id: 'T40',
            headerName: '测试上线',
            assignee: '赵工',
            status: 'pending'
          }
        ]
      }
    ]
  }
];

// ── 主组件 ──
export default function ProjectProgressPage() {
  const { message } = App.useApp();

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  // 根据筛选条件过滤
  const filteredProjects = useMemo(() => {
    return MOCK_PROJECTS.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (searchText && !p.name.includes(searchText) && !p.id.includes(searchText)) return false;
      return true;
    });
  }, [searchText, statusFilter]);

  // 统计
  const stats = useMemo(() => {
    const total = MOCK_PROJECTS.length;
    const completed = MOCK_PROJECTS.filter((p) => p.status === 'completed').length;
    const inProgress = MOCK_PROJECTS.filter((p) => p.status === 'in-progress').length;
    const atRisk = MOCK_PROJECTS.filter((p) => p.status === 'at-risk').length;
    return { total, completed, inProgress, atRisk };
  }, []);

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
  }, []);

  const handleRefresh = useCallback(() => {
    message.info('数据刷新中...');
  }, [message]);

  const handleRowClick = useCallback((record: ProjectItem) => {
    setSelectedProject(record);
    setDrawerOpen(true);
  }, []);

  // ── 表格列 ──
  const columns: ColDef<ProjectItem>[] = [
    {
      headerName: '项目编号',
      field: 'id',
      width: 120,
      cellRenderer: (params: ICellRendererParams<ProjectItem>) => (
        <span className={styles.weight500}>{params.value as string}</span>
      )
    },
    {
      headerName: '项目名称',
      field: 'name',
      width: 220
    },
    {
      headerName: '负责人',
      field: 'manager',
      width: 80
    },
    {
      headerName: '进度',
      width: 180,
      cellRenderer: (params: ICellRendererParams<ProjectItem>) => {
        const r = params.data!;
        return (
          <Progress
            percent={r.progress}
            size='small'
            strokeColor={
              r.status === 'at-risk'
                ? designTokens.supportError
                : r.status === 'completed'
                  ? designTokens.supportSuccess
                  : designTokens.blue60
            }
          />
        );
      }
    },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProjectItem>) => {
        const status = params.value as string;
        const info = STATUS_MAP[status] ?? { color: 'default', text: status };
        return <Tag color={info.color}>{info.text}</Tag>;
      }
    },
    {
      headerName: '开始日期',
      field: 'startDate',
      width: 110,
      cellRenderer: (params: ICellRendererParams<ProjectItem>) =>
        dayjs(params.value as string).format('YYYY-MM-DD')
    },
    {
      headerName: '结束日期',
      field: 'endDate',
      width: 110,
      cellRenderer: (params: ICellRendererParams<ProjectItem>) =>
        dayjs(params.value as string).format('YYYY-MM-DD')
    },
    {
      headerName: '里程碑',
      width: 80,
      cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams<ProjectItem>) => {
        const r = params.data!;
        const done = r.milestones.filter((m) => m.status === 'completed').length;
        return (
          <span className={styles.text12}>
            {done}/{r.milestones.length}
          </span>
        );
      }
    }
  ];

  // ── Drawer: 里程碑 Steps ──
  const milestoneSteps = useMemo(() => {
    if (!selectedProject) return [];
    return selectedProject.milestones.map((m) => {
      let status: 'finish' | 'process' | 'wait' | 'error' = 'wait';
      if (m.status === 'completed') status = 'finish';
      else if (m.status === 'in-progress') status = 'process';

      const completedTasks = m.tasks.filter((t) => t.status === 'completed').length;

      return {
        title: m.headerName,
        description: `${dayjs(m.dueDate).format('YYYY-MM-DD')}`,
        status,
        content: (
          <div className={styles.text12}>
            <div className={styles.textSecondary}>{m.description}</div>
            <div style={{ marginTop: designTokens.spacing03 }}>
              {m.tasks.map((t) => (
                <div key={t.id} className={styles.taskRow}>
                  <span
                    className={
                      t.status === 'completed'
                        ? styles.taskDotCompleted
                        : t.status === 'in-progress'
                          ? styles.taskDotInProgress
                          : styles.taskDotPending
                    }
                  />
                  <span
                    style={{
                      textDecoration: t.status === 'completed' ? 'line-through' : undefined,
                      color: t.status === 'completed' ? 'var(--text-placeholder)' : undefined
                    }}
                  >
                    {t.headerName}
                  </span>
                  <span className={styles.textPlaceholder}>({t.assignee})</span>
                </div>
              ))}
            </div>
            <div className={styles.textPlaceholder} style={{ marginTop: designTokens.spacing02 }}>
              任务进度: {completedTasks}/{m.tasks.length}
            </div>
          </div>
        )
      };
    });
  }, [selectedProject]);

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '项目进度',
          children: (
            <div className={styles.padded2}>
              <div className={styles.flexCol}>
                {/* 统计卡片 */}
                <Row gutter={12}>
                  <Col span={6}>
                    <PaneCard size='small'>
                      <Statistic
                        title='项目总数'
                        value={stats.total}
                        styles={{
                          content: {
                            color: designTokens.textPrimary,
                            fontSize: 24,
                            fontWeight: 600
                          }
                        }}
                        prefix={<ProjectOutlined className={styles.interactive} />}
                      />
                    </PaneCard>
                  </Col>
                  <Col span={6}>
                    <PaneCard size='small'>
                      <Statistic
                        title='进行中'
                        value={stats.inProgress}
                        styles={{
                          content: {
                            color: designTokens.blue60,
                            fontSize: 24,
                            fontWeight: 600
                          }
                        }}
                        prefix={<ClockCircleOutlined className={styles.interactive} />}
                      />
                    </PaneCard>
                  </Col>
                  <Col span={6}>
                    <PaneCard size='small'>
                      <Statistic
                        title='已完成'
                        value={stats.completed}
                        styles={{
                          content: {
                            color: designTokens.supportSuccess,
                            fontSize: 24,
                            fontWeight: 600
                          }
                        }}
                        prefix={<CheckCircleOutlined className={styles.supportSuccess} />}
                      />
                    </PaneCard>
                  </Col>
                  <Col span={6}>
                    <PaneCard size='small'>
                      <Statistic
                        title='有风险'
                        value={stats.atRisk}
                        styles={{
                          content: {
                            color: designTokens.supportError,
                            fontSize: 24,
                            fontWeight: 600
                          }
                        }}
                        prefix={<ExclamationCircleOutlined className={styles.supportError} />}
                      />
                    </PaneCard>
                  </Col>
                </Row>

                {/* 主内容区 */}
                <div className={styles.flexCol2}>
                  <div className={styles.weight600}>
                    <FundProjectionScreenOutlined style={{ marginRight: designTokens.spacing03 }} />
                    项目进度总览
                  </div>

                  {/* 工具栏 */}
                  <div className={styles.flexCenter}>
                    <Space size={8} wrap>
                      <Select
                        size='small'
                        style={{ width: 120 }}
                        value={statusFilter}
                        options={STATUS_OPTIONS}
                        onChange={(val) => setStatusFilter(val)}
                      />
                    </Space>
                    <Space size={8}>
                      <Input
                        size='small'
                        placeholder='搜索项目名称/编号'
                        prefix={<SearchOutlined className={styles.textPlaceholder} />}
                        value={searchText}
                        onChange={(e) => handleSearch(e.target.value)}
                        allowClear
                        className={styles.w180}
                      />
                      <Button
                        size='small'
                        icon={<ReloadOutlined />}
                        className={styles.bordered}
                        onClick={handleRefresh}
                      >
                        刷新
                      </Button>
                    </Space>
                  </div>

                  {/* 表格 */}
                  <div className={styles.padded3}>
                    <AgGridCrudPage
                      rowData={filteredProjects}
                      columnDefs={columns}
                      getRowId={(params) => String(params.data.id)}
                      autoHeight
                      pagination={false}
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                  </div>

                  {/* 底部信息 */}
                  <div className={styles.flexJustify}>
                    <span>
                      当前显示 {filteredProjects.length} 条 / 共 {MOCK_PROJECTS.length} 条
                    </span>
                    <span>点击行查看里程碑详情</span>
                  </div>
                </div>
              </div>

              {/* 里程碑详情抽屉 */}
              <Drawer
                title={
                  selectedProject ? (
                    <Space>
                      <FlagOutlined />
                      <span>{selectedProject.name}</span>
                      <Tag color={STATUS_MAP[selectedProject.status]?.color}>
                        {STATUS_MAP[selectedProject.status]?.text}
                      </Tag>
                    </Space>
                  ) : (
                    '里程碑详情'
                  )
                }
                open={drawerOpen}
                onClose={() => {
                  setDrawerOpen(false);
                  setSelectedProject(null);
                }}
                size={680}
                destroyOnHidden
              >
                {selectedProject ? (
                  <div>
                    <div className={styles.milestoneCard}>
                      <Row gutter={[16, 8]}>
                        <Col span={12}>
                          <span className={styles.textPlaceholder}>编号：</span>
                          <strong>{selectedProject.id}</strong>
                        </Col>
                        <Col span={12}>
                          <span className={styles.textPlaceholder}>负责人：</span>
                          {selectedProject.manager}
                        </Col>
                        <Col span={12}>
                          <span className={styles.textPlaceholder}>开始：</span>
                          {dayjs(selectedProject.startDate).format('YYYY-MM-DD')}
                        </Col>
                        <Col span={12}>
                          <span className={styles.textPlaceholder}>截止：</span>
                          {dayjs(selectedProject.endDate).format('YYYY-MM-DD')}
                        </Col>
                        <Col span={24}>
                          <span className={styles.textPlaceholder}>总体进度：</span>
                          <Progress percent={selectedProject.progress} size='small' />
                        </Col>
                      </Row>
                    </div>

                    <div
                      style={{
                        fontWeight: 500,
                        marginBottom: designTokens.spacing04,
                        fontSize: designTokens.fontSizeHeading02
                      }}
                    >
                      <FlagOutlined style={{ marginRight: designTokens.spacing03 }} />
                      里程碑 ({selectedProject.milestones.filter((m) => m.status === 'completed').length}/
                      {selectedProject.milestones.length})
                    </div>

                    <Steps orientation='vertical' size='small' current={-1} items={milestoneSteps} />
                  </div>
                ) : (
                  <div className={styles.padded}>暂无数据</div>
                )}
              </Drawer>
            </div>
          )
        }
      ]}
    />
  );
}
