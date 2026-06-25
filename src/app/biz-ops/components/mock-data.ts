/**
 * Biz-Ops 运营看板静态 Mock 数据
 *
 * 后端/数据库已移除，前端使用本文件提供的静态数据维持 UI 完整展示。
 * 所有时间字段使用 dayjs 动态生成，保证界面始终展示"新鲜"数据。
 */
import dayjs from 'dayjs';

// ─── 时间辅助 ──────────────────────────────────────────────────────────

const daysAgo = (d: number, h = 0) => dayjs().subtract(d, 'day').add(h, 'hour').toISOString();
const daysLater = (d: number, h = 0) => dayjs().add(d, 'day').add(h, 'hour').toISOString();
const hoursAgo = (h: number) => dayjs().subtract(h, 'hour').toISOString();
const hoursLater = (h: number) => dayjs().add(h, 'hour').toISOString();
const today = (h: number) => dayjs().startOf('day').add(h, 'hour').toISOString();

// ═══════════════════════════════════════════════════════════════════════
// 工作台（WorkbenchPage）
// ═══════════════════════════════════════════════════════════════════════

export interface MockTaskStatistics {
  pending: number;
  inProgress: number;
  overdueToday: number;
  completedThisWeek: number;
}

export interface MockTimelineEntry {
  id: string;
  action: string;
  actorId?: string;
  actorName?: string;
  detail?: Record<string, unknown>;
  createdAt: string;
}

export interface MockTask {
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
  timeline?: MockTimelineEntry[];
}

export const MOCK_STATISTICS: MockTaskStatistics = {
  pending: 5,
  inProgress: 8,
  overdueToday: 2,
  completedThisWeek: 15,
};

export const MOCK_TASKS: MockTask[] = [
  // ── PENDING（待认领） ──
  {
    id: 'task-001',
    title: '审核销售订单 SO-2024-0156',
    description: '客户华东建材的订单金额超过10万，需主管审批后生效',
    taskType: 'ORDER',
    status: 'PENDING',
    priority: 'HIGH',
    sourceModule: 'OMS',
    sourceRef: 'SO-2024-0156',
    sourceLabel: '销售订单 SO-2024-0156',
    dueAt: hoursLater(3),
    isOverdue: false,
    createdAt: hoursAgo(2),
    template: { name: '订单审核', code: 'ORDER_REVIEW' },
    timeline: [
      { id: 'tl-001a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(2) },
    ],
  },
  {
    id: 'task-002',
    title: '安排生产工单 WO-0617-003',
    description: '玻璃切割订单已确认，需安排产线生产',
    taskType: 'PRODUCTION',
    status: 'PENDING',
    priority: 'NORMAL',
    assigneeId: undefined,
    sourceModule: 'MES',
    sourceRef: 'WO-0617-003',
    sourceLabel: '生产工单 WO-0617-003',
    dueAt: daysLater(1),
    isOverdue: false,
    createdAt: hoursAgo(4),
    template: { name: '生产排程', code: 'PROD_SCHEDULE' },
    timeline: [
      { id: 'tl-002a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(4) },
    ],
  },
  {
    id: 'task-003',
    title: '出库拣货单 PK-0617-012',
    description: '华东区域3笔订单合并拣货，需今日完成',
    taskType: 'WAREHOUSE',
    status: 'PENDING',
    priority: 'URGENT',
    sourceModule: 'WMS',
    sourceRef: 'PK-0617-012',
    sourceLabel: '拣货单 PK-0617-012',
    dueAt: hoursLater(1),
    isOverdue: false,
    createdAt: hoursAgo(1),
    timeline: [
      { id: 'tl-003a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(1) },
    ],
  },
  {
    id: 'task-004',
    title: '来料检验 IQC-0617-008',
    description: '原材料硅砂批次到货，需质检确认后方可入库',
    taskType: 'QUALITY',
    status: 'PENDING',
    priority: 'NORMAL',
    sourceModule: 'QMS',
    sourceRef: 'IQC-0617-008',
    sourceLabel: '来料检验 IQC-0617-008',
    dueAt: daysLater(2),
    isOverdue: false,
    createdAt: hoursAgo(6),
    timeline: [
      { id: 'tl-004a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(6) },
    ],
  },
  {
    id: 'task-005',
    title: '审核退货单 RT-2024-0032',
    description: '客户申请退货，需核实原因并审批',
    taskType: 'ORDER',
    status: 'PENDING',
    priority: 'LOW',
    sourceModule: 'OMS',
    sourceRef: 'RT-2024-0032',
    sourceLabel: '退货单 RT-2024-0032',
    dueAt: daysLater(3),
    isOverdue: false,
    createdAt: daysAgo(0, -8),
    timeline: [
      { id: 'tl-005a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(0, -8) },
    ],
  },

  // ── CLAIMED（已认领） ──
  {
    id: 'task-006',
    title: '审核销售订单 SO-2024-0149',
    description: '客户南方装饰的紧急订单，金额8.5万',
    taskType: 'ORDER',
    status: 'CLAIMED',
    priority: 'HIGH',
    assigneeId: '李明',
    sourceModule: 'OMS',
    sourceRef: 'SO-2024-0149',
    sourceLabel: '销售订单 SO-2024-0149',
    dueAt: hoursLater(5),
    isOverdue: false,
    claimedAt: hoursAgo(1),
    createdAt: hoursAgo(3),
    template: { name: '订单审核', code: 'ORDER_REVIEW' },
    timeline: [
      { id: 'tl-006a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(3) },
      { id: 'tl-006b', action: 'CLAIMED', actorName: '李明', createdAt: hoursAgo(1) },
    ],
  },
  {
    id: 'task-007',
    title: '钢化炉维护巡检 MR-0617-001',
    description: '3号钢化炉周期性维护巡检任务',
    taskType: 'PRODUCTION',
    status: 'CLAIMED',
    priority: 'NORMAL',
    assigneeId: '王强',
    sourceModule: 'MES',
    sourceRef: 'MR-0617-001',
    sourceLabel: '设备巡检 MR-0617-001',
    dueAt: daysLater(1, 6),
    isOverdue: false,
    claimedAt: hoursAgo(2),
    createdAt: daysAgo(1),
    timeline: [
      { id: 'tl-007a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(1) },
      { id: 'tl-007b', action: 'CLAIMED', actorName: '王强', createdAt: hoursAgo(2) },
    ],
  },
  {
    id: 'task-008',
    title: '成品入库验收 WH-0617-045',
    description: 'A3产线成品下线，需办理入库手续',
    taskType: 'WAREHOUSE',
    status: 'CLAIMED',
    priority: 'NORMAL',
    assigneeId: '赵丽',
    sourceModule: 'WMS',
    sourceRef: 'WH-0617-045',
    sourceLabel: '入库单 WH-0617-045',
    dueAt: daysLater(0, 4),
    isOverdue: false,
    claimedAt: hoursAgo(3),
    createdAt: hoursAgo(5),
    timeline: [
      { id: 'tl-008a', action: 'CREATED', actorName: '系统', createdAt: hoursAgo(5) },
      { id: 'tl-008b', action: 'CLAIMED', actorName: '赵丽', createdAt: hoursAgo(3) },
    ],
  },
  {
    id: 'task-009',
    title: '审核报价单 QT-2024-0078',
    description: '新客户首次报价，需核实定价合理性',
    taskType: 'ORDER',
    status: 'CLAIMED',
    priority: 'LOW',
    assigneeId: '张三',
    sourceModule: 'OMS',
    sourceRef: 'QT-2024-0078',
    sourceLabel: '报价单 QT-2024-0078',
    dueAt: daysLater(2),
    isOverdue: false,
    claimedAt: hoursAgo(4),
    createdAt: daysAgo(1, -2),
    timeline: [
      { id: 'tl-009a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(1, -2) },
      { id: 'tl-009b', action: 'CLAIMED', actorName: '张三', createdAt: hoursAgo(4) },
    ],
  },

  // ── IN_PROGRESS（进行中） ──
  {
    id: 'task-010',
    title: '审核销售订单 SO-2024-0141',
    description: '大客户年度框架订单，金额52万',
    taskType: 'ORDER',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    assigneeId: '张三',
    sourceModule: 'OMS',
    sourceRef: 'SO-2024-0141',
    sourceLabel: '销售订单 SO-2024-0141',
    dueAt: hoursLater(2),
    isOverdue: false,
    claimedAt: daysAgo(1),
    startedAt: hoursAgo(6),
    createdAt: daysAgo(2),
    template: { name: '订单审核', code: 'ORDER_REVIEW' },
    timeline: [
      { id: 'tl-010a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(2) },
      { id: 'tl-010b', action: 'CLAIMED', actorName: '张三', createdAt: daysAgo(1) },
      { id: 'tl-010c', action: 'STARTED', actorName: '张三', createdAt: hoursAgo(6) },
    ],
  },
  {
    id: 'task-011',
    title: '排产优化调整 PA-0617-002',
    description: '本周排产计划需根据急单调整优先级',
    taskType: 'PRODUCTION',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    assigneeId: '李明',
    sourceModule: 'MES',
    sourceRef: 'PA-0617-002',
    sourceLabel: '排产调整 PA-0617-002',
    dueAt: hoursLater(4),
    isOverdue: false,
    claimedAt: daysAgo(1, -4),
    startedAt: hoursAgo(8),
    createdAt: daysAgo(2, -2),
    timeline: [
      { id: 'tl-011a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(2, -2) },
      { id: 'tl-011b', action: 'CLAIMED', actorName: '李明', createdAt: daysAgo(1, -4) },
      { id: 'tl-011c', action: 'STARTED', actorName: '李明', createdAt: hoursAgo(8) },
    ],
  },
  {
    id: 'task-012',
    title: '库存盘点 SP-0617-001',
    description: 'A仓库季度盘点，需核实账实差异',
    taskType: 'WAREHOUSE',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    assigneeId: '赵丽',
    sourceModule: 'WMS',
    sourceRef: 'SP-0617-001',
    sourceLabel: '盘点单 SP-0617-001',
    dueAt: daysLater(1),
    isOverdue: false,
    claimedAt: daysAgo(2),
    startedAt: daysAgo(1),
    createdAt: daysAgo(3),
    timeline: [
      { id: 'tl-012a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(3) },
      { id: 'tl-012b', action: 'CLAIMED', actorName: '赵丽', createdAt: daysAgo(2) },
      { id: 'tl-012c', action: 'STARTED', actorName: '赵丽', createdAt: daysAgo(1) },
    ],
  },
  {
    id: 'task-013',
    title: '成品出厂检验 FQC-0617-019',
    description: '钢化玻璃批次出厂前最终质检',
    taskType: 'QUALITY',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    assigneeId: '王强',
    sourceModule: 'QMS',
    sourceRef: 'FQC-0617-019',
    sourceLabel: '出厂检验 FQC-0617-019',
    dueAt: hoursLater(6),
    isOverdue: false,
    claimedAt: hoursAgo(10),
    startedAt: hoursAgo(5),
    createdAt: daysAgo(1, -3),
    timeline: [
      { id: 'tl-013a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(1, -3) },
      { id: 'tl-013b', action: 'CLAIMED', actorName: '王强', createdAt: hoursAgo(10) },
      { id: 'tl-013c', action: 'STARTED', actorName: '王强', createdAt: hoursAgo(5) },
    ],
  },
  {
    id: 'task-014',
    title: '发货装车确认 SH-0617-033',
    description: '3车次合并发货，需确认装车清单',
    taskType: 'WAREHOUSE',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    assigneeId: '赵丽',
    sourceModule: 'WMS',
    sourceRef: 'SH-0617-033',
    sourceLabel: '发货单 SH-0617-033',
    dueAt: daysLater(0, 8),
    isOverdue: false,
    claimedAt: hoursAgo(6),
    startedAt: hoursAgo(3),
    createdAt: daysAgo(1, -6),
    timeline: [
      { id: 'tl-014a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(1, -6) },
      { id: 'tl-014b', action: 'CLAIMED', actorName: '赵丽', createdAt: hoursAgo(6) },
      { id: 'tl-014c', action: 'STARTED', actorName: '赵丽', createdAt: hoursAgo(3) },
    ],
  },

  // ── 逾期（IN_PROGRESS + isOverdue） ──
  {
    id: 'task-015',
    title: '加急生产工单 WO-0615-017',
    description: '客户临时加单，已逾期1天未完成',
    taskType: 'PRODUCTION',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    assigneeId: '李明',
    sourceModule: 'MES',
    sourceRef: 'WO-0615-017',
    sourceLabel: '生产工单 WO-0615-017',
    dueAt: daysAgo(1),
    isOverdue: true,
    claimedAt: daysAgo(3),
    startedAt: daysAgo(2),
    createdAt: daysAgo(4),
    template: { name: '加急生产', code: 'URGENT_PROD' },
    timeline: [
      { id: 'tl-015a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(4) },
      { id: 'tl-015b', action: 'CLAIMED', actorName: '李明', createdAt: daysAgo(3) },
      { id: 'tl-015c', action: 'STARTED', actorName: '李明', createdAt: daysAgo(2) },
      { id: 'tl-015d', action: 'OVERDUE', createdAt: daysAgo(1) },
    ],
  },
  {
    id: 'task-016',
    title: '客诉处理 CP-2024-0015',
    description: '客户反馈批次质量问题，需48h内响应',
    taskType: 'QUALITY',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    assigneeId: '王强',
    sourceModule: 'QMS',
    sourceRef: 'CP-2024-0015',
    sourceLabel: '客诉处理 CP-2024-0015',
    dueAt: daysAgo(0, -6),
    isOverdue: true,
    claimedAt: daysAgo(2),
    startedAt: daysAgo(1),
    createdAt: daysAgo(3),
    timeline: [
      { id: 'tl-016a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(3) },
      { id: 'tl-016b', action: 'CLAIMED', actorName: '王强', createdAt: daysAgo(2) },
      { id: 'tl-016c', action: 'STARTED', actorName: '王强', createdAt: daysAgo(1) },
      { id: 'tl-016d', action: 'OVERDUE', createdAt: hoursAgo(6) },
    ],
  },

  // ── COMPLETED（已完成） ──
  {
    id: 'task-017',
    title: '审核销售订单 SO-2024-0138',
    description: '常规订单审核已完成',
    taskType: 'ORDER',
    status: 'COMPLETED',
    priority: 'NORMAL',
    assigneeId: '张三',
    sourceModule: 'OMS',
    sourceRef: 'SO-2024-0138',
    sourceLabel: '销售订单 SO-2024-0138',
    dueAt: daysAgo(1),
    isOverdue: false,
    claimedAt: daysAgo(3),
    startedAt: daysAgo(2),
    completedAt: daysAgo(1),
    createdAt: daysAgo(4),
    template: { name: '订单审核', code: 'ORDER_REVIEW' },
    timeline: [
      { id: 'tl-017a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(4) },
      { id: 'tl-017b', action: 'CLAIMED', actorName: '张三', createdAt: daysAgo(3) },
      { id: 'tl-017c', action: 'STARTED', actorName: '张三', createdAt: daysAgo(2) },
      { id: 'tl-017d', action: 'COMPLETED', actorName: '张三', createdAt: daysAgo(1) },
    ],
  },
  {
    id: 'task-018',
    title: '原材料入库验收 WH-0615-023',
    description: '硅砂入库已完成',
    taskType: 'WAREHOUSE',
    status: 'COMPLETED',
    priority: 'NORMAL',
    assigneeId: '赵丽',
    sourceModule: 'WMS',
    sourceRef: 'WH-0615-023',
    sourceLabel: '入库单 WH-0615-023',
    dueAt: daysAgo(2),
    isOverdue: false,
    claimedAt: daysAgo(4),
    startedAt: daysAgo(3),
    completedAt: daysAgo(2),
    createdAt: daysAgo(5),
    timeline: [
      { id: 'tl-018a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(5) },
      { id: 'tl-018b', action: 'CLAIMED', actorName: '赵丽', createdAt: daysAgo(4) },
      { id: 'tl-018c', action: 'STARTED', actorName: '赵丽', createdAt: daysAgo(3) },
      { id: 'tl-018d', action: 'COMPLETED', actorName: '赵丽', createdAt: daysAgo(2) },
    ],
  },
  {
    id: 'task-019',
    title: '工序报工确认 WO-0614-012',
    description: '切割工序报工已确认',
    taskType: 'PRODUCTION',
    status: 'COMPLETED',
    priority: 'LOW',
    assigneeId: '李明',
    sourceModule: 'MES',
    sourceRef: 'WO-0614-012',
    sourceLabel: '生产工单 WO-0614-012',
    dueAt: daysAgo(1, -6),
    isOverdue: false,
    claimedAt: daysAgo(3, -2),
    startedAt: daysAgo(2, -4),
    completedAt: daysAgo(1, -6),
    createdAt: daysAgo(5),
    timeline: [
      { id: 'tl-019a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(5) },
      { id: 'tl-019b', action: 'CLAIMED', actorName: '李明', createdAt: daysAgo(3, -2) },
      { id: 'tl-019c', action: 'STARTED', actorName: '李明', createdAt: daysAgo(2, -4) },
      { id: 'tl-019d', action: 'COMPLETED', actorName: '李明', createdAt: daysAgo(1, -6) },
    ],
  },
  {
    id: 'task-020',
    title: '产线首件检验 FAI-0616-005',
    description: 'B2产线换型后首件检验已通过',
    taskType: 'QUALITY',
    status: 'COMPLETED',
    priority: 'HIGH',
    assigneeId: '王强',
    sourceModule: 'QMS',
    sourceRef: 'FAI-0616-005',
    sourceLabel: '首件检验 FAI-0616-005',
    dueAt: daysAgo(0, -10),
    isOverdue: false,
    claimedAt: daysAgo(1, -8),
    startedAt: daysAgo(1, -6),
    completedAt: daysAgo(1, -4),
    createdAt: daysAgo(2),
    timeline: [
      { id: 'tl-020a', action: 'CREATED', actorName: '系统', createdAt: daysAgo(2) },
      { id: 'tl-020b', action: 'CLAIMED', actorName: '王强', createdAt: daysAgo(1, -8) },
      { id: 'tl-020c', action: 'STARTED', actorName: '王强', createdAt: daysAgo(1, -6) },
      { id: 'tl-020d', action: 'COMPLETED', actorName: '王强', createdAt: daysAgo(1, -4) },
    ],
  },
];

// ═══════════════════════════════════════════════════════════════════════
// 仪表盘（DashboardPage）
// ═══════════════════════════════════════════════════════════════════════

export interface MockDashboardOverview {
  activeTasks: number;
  completedThisWeek: number;
  totalThisWeek: number;
  completionRate: number;
  onTimeRate: number;
  overdueTasks: number;
  avgProcessingHours: number;
  createdThisWeek: number;
}

export interface MockTrendItem {
  date: string;
  created: number;
  completed: number;
  overdue: number;
}

export interface MockWorkloadItem {
  userId: string;
  userName: string;
  taskType: string;
  activeCount: number;
  overdueCount: number;
}

export const MOCK_DASHBOARD_OVERVIEW: MockDashboardOverview = {
  activeTasks: 18,
  completedThisWeek: 15,
  totalThisWeek: 33,
  completionRate: 78.5,
  onTimeRate: 85.2,
  overdueTasks: 2,
  avgProcessingHours: 6.8,
  createdThisWeek: 18,
};

function generateTrendData(days: number): MockTrendItem[] {
  const result: MockTrendItem[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = dayjs().subtract(i, 'day').format('YYYY-MM-DD');
    const base = days <= 7 ? 3 : 5;
    result.push({
      date,
      created: base + Math.floor(Math.abs(Math.sin(i * 2.1)) * 4),
      completed: base - 1 + Math.floor(Math.abs(Math.cos(i * 1.7)) * 3),
      overdue: Math.floor(Math.abs(Math.sin(i * 0.8)) * 2),
    });
  }
  return result;
}

export const MOCK_TREND_7D: MockTrendItem[] = generateTrendData(7);
export const MOCK_TREND_30D: MockTrendItem[] = generateTrendData(30);

export const MOCK_WORKLOAD: MockWorkloadItem[] = [
  { userId: 'u-001', userName: '张三', taskType: 'ORDER', activeCount: 3, overdueCount: 0 },
  { userId: 'u-001', userName: '张三', taskType: 'PRODUCTION', activeCount: 1, overdueCount: 0 },
  { userId: 'u-002', userName: '李明', taskType: 'PRODUCTION', activeCount: 4, overdueCount: 1 },
  { userId: 'u-002', userName: '李明', taskType: 'ORDER', activeCount: 2, overdueCount: 0 },
  { userId: 'u-003', userName: '赵丽', taskType: 'WAREHOUSE', activeCount: 5, overdueCount: 0 },
  { userId: 'u-003', userName: '赵丽', taskType: 'QUALITY', activeCount: 1, overdueCount: 0 },
  { userId: 'u-004', userName: '王强', taskType: 'QUALITY', activeCount: 3, overdueCount: 1 },
  { userId: 'u-004', userName: '王强', taskType: 'PRODUCTION', activeCount: 2, overdueCount: 0 },
  { userId: 'u-005', userName: '陈芳', taskType: 'ORDER', activeCount: 2, overdueCount: 0 },
  { userId: 'u-005', userName: '陈芳', taskType: 'WAREHOUSE', activeCount: 3, overdueCount: 0 },
];

// ═══════════════════════════════════════════════════════════════════════
// 绩效（PerformancePage）
// ═══════════════════════════════════════════════════════════════════════

export interface MockPerformanceSnapshot {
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

function generateMyPerformance(periodType: string): MockPerformanceSnapshot[] {
  const weekStart = dayjs().startOf('week');
  const periods = periodType === 'WEEKLY' ? 8 : 14;
  return Array.from({ length: periods }, (_, i) => {
    const offset = periodType === 'WEEKLY' ? i : i;
    const pStart = periodType === 'WEEKLY'
      ? weekStart.subtract(i, 'week')
      : dayjs().subtract(i, 'day').startOf('day');
    const pEnd = periodType === 'WEEKLY'
      ? pStart.add(6, 'day').endOf('day')
      : pStart.endOf('day');
    const total = 5 + Math.floor(Math.abs(Math.sin(i * 1.3)) * 8);
    const completed = Math.min(total, Math.floor(total * (0.7 + Math.abs(Math.cos(i * 0.9)) * 0.3)));
    const onTime = Math.floor(completed * (0.75 + Math.abs(Math.cos(i * 1.1)) * 0.2));
    return {
      id: `my-${periodType.toLowerCase()}-${i}`,
      tenantId: 'tenant-001',
      userId: 'u-001',
      periodType,
      periodStart: pStart.toISOString(),
      periodEnd: pEnd.toISOString(),
      totalTasks: total,
      completedTasks: completed,
      completedOnTime: onTime,
      overdueTasks: total - completed,
      completionRate: Math.round((completed / total) * 1000) / 10,
      onTimeRate: total > 0 ? Math.round((onTime / total) * 1000) / 10 : 0,
      avgProcessingHours: Math.round((4 + Math.abs(Math.sin(i * 0.7)) * 6) * 10) / 10,
      computedAt: pEnd.toISOString(),
    };
  });
}

function generateRanking(periodType: string): MockPerformanceSnapshot[] {
  const users = [
    { id: 'u-001', name: '张三' },
    { id: 'u-002', name: '李明' },
    { id: 'u-003', name: '赵丽' },
    { id: 'u-004', name: '王强' },
    { id: 'u-005', name: '陈芳' },
    { id: 'u-006', name: '刘伟' },
  ];
  const pStart = periodType === 'WEEKLY'
    ? dayjs().startOf('week')
    : dayjs().startOf('day');
  const pEnd = periodType === 'WEEKLY'
    ? pStart.add(6, 'day').endOf('day')
    : pStart.endOf('day');

  return users.map((u, i) => {
    const total = 8 + Math.floor(Math.abs(Math.sin(i * 2.3)) * 12);
    const completed = Math.min(total, Math.floor(total * (0.65 + Math.abs(Math.cos(i * 1.7)) * 0.35)));
    const onTime = Math.floor(completed * (0.7 + Math.abs(Math.cos(i * 2.1)) * 0.25));
    return {
      id: `rank-${periodType.toLowerCase()}-${u.id}`,
      tenantId: 'tenant-001',
      userId: `${u.name}(${u.id})`,
      periodType,
      periodStart: pStart.toISOString(),
      periodEnd: pEnd.toISOString(),
      totalTasks: total,
      completedTasks: completed,
      completedOnTime: onTime,
      overdueTasks: total - completed,
      completionRate: Math.round((completed / total) * 1000) / 10,
      onTimeRate: total > 0 ? Math.round((onTime / total) * 1000) / 10 : 0,
      avgProcessingHours: Math.round((3 + Math.abs(Math.sin(i * 1.5)) * 8) * 10) / 10,
      computedAt: dayjs().toISOString(),
    };
  }).sort((a, b) => b.completionRate - a.completionRate);
}

export const MOCK_MY_PERFORMANCE_WEEKLY: MockPerformanceSnapshot[] = generateMyPerformance('WEEKLY');
export const MOCK_MY_PERFORMANCE_DAILY: MockPerformanceSnapshot[] = generateMyPerformance('DAILY');
export const MOCK_RANKING_WEEKLY: MockPerformanceSnapshot[] = generateRanking('WEEKLY');
export const MOCK_RANKING_DAILY: MockPerformanceSnapshot[] = generateRanking('DAILY');

// ═══════════════════════════════════════════════════════════════════════
// 订单进度（OrderProgressView）
// ═══════════════════════════════════════════════════════════════════════

export interface MockOrderStage {
  key: string;
  label: string;
  status: 'done' | 'current' | 'pending';
  enteredAt?: string;
  duration?: number;
}

export interface MockRelatedTask {
  id: string;
  title: string;
  status: string;
  assigneeId?: string;
  dueAt: string;
  isOverdue: boolean;
}

export interface MockOrderProgressItem {
  orderId: string;
  orderNo: string;
  partnerName: string;
  deliveryDate: string;
  orderType: string;
  status: string;
  statusLabel: string;
  progressPct: number;
  currentStageIndex: number;
  totalStages: number;
  stages: MockOrderStage[];
  relatedTasks: MockRelatedTask[];
  isDeliveryAtRisk: boolean;
  createdAt: string;
  dealAmount: number;
}

export interface MockOrderProgressSummary {
  activeOrders: number;
  deliveredThisWeek: number;
  atRiskCount: number;
  avgFulfillmentDays: number;
}

export const MOCK_ORDER_SUMMARY: MockOrderProgressSummary = {
  activeOrders: 12,
  deliveredThisWeek: 5,
  atRiskCount: 2,
  avgFulfillmentDays: 7.5,
};

export const MOCK_ORDERS: MockOrderProgressItem[] = [
  {
    orderId: 'ord-001',
    orderNo: 'SO-2024-0156',
    partnerName: '华东建材有限公司',
    deliveryDate: daysLater(3).slice(0, 10),
    orderType: 'STANDARD',
    status: 'PRODUCING',
    statusLabel: '生产中',
    progressPct: 45,
    currentStageIndex: 2,
    totalStages: 7,
    stages: [
      { key: 'PENDING', label: '待确认', status: 'done', enteredAt: daysAgo(5), duration: 4 },
      { key: 'PRODUCTION_CONFIRM', label: '生产确认', status: 'done', enteredAt: daysAgo(4), duration: 8 },
      { key: 'PREPARING', label: '备料', status: 'done', enteredAt: daysAgo(3), duration: 24 },
      { key: 'PRODUCING', label: '生产中', status: 'current', enteredAt: daysAgo(2) },
      { key: 'WAREHOUSED', label: '已入库', status: 'pending' },
      { key: 'PENDING_SORT', label: '待分拣', status: 'pending' },
      { key: 'PENDING_SHIP', label: '待发货', status: 'pending' },
    ],
    relatedTasks: [
      { id: 'task-001', title: '审核销售订单', status: 'COMPLETED', assigneeId: '张三', dueAt: daysAgo(4), isOverdue: false },
      { id: 'task-011', title: '排产优化调整', status: 'IN_PROGRESS', assigneeId: '李明', dueAt: hoursLater(4), isOverdue: false },
    ],
    isDeliveryAtRisk: false,
    createdAt: daysAgo(5),
    dealAmount: 125000,
  },
  {
    orderId: 'ord-002',
    orderNo: 'SO-2024-0149',
    partnerName: '南方装饰集团',
    deliveryDate: daysLater(1).slice(0, 10),
    orderType: 'URGENT',
    status: 'WAREHOUSED',
    statusLabel: '已入库',
    progressPct: 72,
    currentStageIndex: 4,
    totalStages: 7,
    stages: [
      { key: 'PENDING', label: '待确认', status: 'done', enteredAt: daysAgo(7), duration: 2 },
      { key: 'PRODUCTION_CONFIRM', label: '生产确认', status: 'done', enteredAt: daysAgo(6), duration: 4 },
      { key: 'PREPARING', label: '备料', status: 'done', enteredAt: daysAgo(5), duration: 12 },
      { key: 'PRODUCING', label: '生产中', status: 'done', enteredAt: daysAgo(3), duration: 48 },
      { key: 'WAREHOUSED', label: '已入库', status: 'current', enteredAt: daysAgo(1) },
      { key: 'PENDING_SORT', label: '待分拣', status: 'pending' },
      { key: 'PENDING_SHIP', label: '待发货', status: 'pending' },
    ],
    relatedTasks: [
      { id: 'task-006', title: '审核销售订单', status: 'CLAIMED', assigneeId: '李明', dueAt: hoursLater(5), isOverdue: false },
      { id: 'task-014', title: '发货装车确认', status: 'IN_PROGRESS', assigneeId: '赵丽', dueAt: daysLater(0, 8), isOverdue: false },
    ],
    isDeliveryAtRisk: true,
    createdAt: daysAgo(7),
    dealAmount: 85000,
  },
  {
    orderId: 'ord-003',
    orderNo: 'SO-2024-0141',
    partnerName: '恒大门窗科技',
    deliveryDate: daysAgo(1).slice(0, 10),
    orderType: 'STANDARD',
    status: 'SHIPPED',
    statusLabel: '已发货',
    progressPct: 85,
    currentStageIndex: 6,
    totalStages: 7,
    stages: [
      { key: 'PENDING', label: '待确认', status: 'done', enteredAt: daysAgo(12), duration: 4 },
      { key: 'PRODUCTION_CONFIRM', label: '生产确认', status: 'done', enteredAt: daysAgo(11), duration: 6 },
      { key: 'PREPARING', label: '备料', status: 'done', enteredAt: daysAgo(9), duration: 24 },
      { key: 'PRODUCING', label: '生产中', status: 'done', enteredAt: daysAgo(6), duration: 72 },
      { key: 'WAREHOUSED', label: '已入库', status: 'done', enteredAt: daysAgo(3), duration: 12 },
      { key: 'PENDING_SORT', label: '待分拣', status: 'done', enteredAt: daysAgo(2), duration: 4 },
      { key: 'SHIPPED', label: '已发货', status: 'current', enteredAt: daysAgo(1) },
    ],
    relatedTasks: [
      { id: 'task-010', title: '审核销售订单', status: 'IN_PROGRESS', assigneeId: '张三', dueAt: hoursLater(2), isOverdue: false },
    ],
    isDeliveryAtRisk: true,
    createdAt: daysAgo(12),
    dealAmount: 520000,
  },
  {
    orderId: 'ord-004',
    orderNo: 'SO-2024-0162',
    partnerName: '中建幕墙工程',
    deliveryDate: daysLater(7).slice(0, 10),
    orderType: 'STANDARD',
    status: 'PREPARING',
    statusLabel: '备料中',
    progressPct: 25,
    currentStageIndex: 1,
    totalStages: 7,
    stages: [
      { key: 'PENDING', label: '待确认', status: 'done', enteredAt: daysAgo(3), duration: 6 },
      { key: 'PREPARING', label: '备料', status: 'current', enteredAt: daysAgo(2) },
      { key: 'PRODUCING', label: '生产中', status: 'pending' },
      { key: 'WAREHOUSED', label: '已入库', status: 'pending' },
      { key: 'PENDING_SORT', label: '待分拣', status: 'pending' },
      { key: 'PENDING_SHIP', label: '待发货', status: 'pending' },
      { key: 'COMPLETED', label: '已完成', status: 'pending' },
    ],
    relatedTasks: [
      { id: 'task-002', title: '安排生产工单', status: 'PENDING', dueAt: daysLater(1), isOverdue: false },
    ],
    isDeliveryAtRisk: false,
    createdAt: daysAgo(3),
    dealAmount: 210000,
  },
  {
    orderId: 'ord-005',
    orderNo: 'SO-2024-0170',
    partnerName: '绿城玻璃制品',
    deliveryDate: daysLater(10).slice(0, 10),
    orderType: 'STANDARD',
    status: 'PENDING',
    statusLabel: '待确认',
    progressPct: 5,
    currentStageIndex: 0,
    totalStages: 7,
    stages: [
      { key: 'PENDING', label: '待确认', status: 'current', enteredAt: hoursAgo(6) },
      { key: 'PRODUCTION_CONFIRM', label: '生产确认', status: 'pending' },
      { key: 'PREPARING', label: '备料', status: 'pending' },
      { key: 'PRODUCING', label: '生产中', status: 'pending' },
      { key: 'WAREHOUSED', label: '已入库', status: 'pending' },
      { key: 'PENDING_SHIP', label: '待发货', status: 'pending' },
      { key: 'COMPLETED', label: '已完成', status: 'pending' },
    ],
    relatedTasks: [],
    isDeliveryAtRisk: false,
    createdAt: hoursAgo(6),
    dealAmount: 68000,
  },
];
