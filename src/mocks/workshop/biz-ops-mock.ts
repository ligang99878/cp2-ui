/**
 * UI 工坊 — 运营看板（Biz-Ops）+ 主仪表盘 Mock
 *
 * 覆盖两组 API：
 * A) 主仪表盘（DashboardPage）: /api/admin/dashboard/stats + /operations-stats
 * B) 运营看板（BizOpsWorkbench）: /biz-ops/tasks* + /biz-ops/dashboard + /performance
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDate, fmtDatetime, addDays } from './mock-helpers';

// ── A) 主仪表盘 DashboardStats ──────────────────────────────────

const DASHBOARD_STATS = {
  entityTypes: { total: 24, byCompleteness: { complete: 18, partial: 4, empty: 2 } },
  characteristics: { total: 86, withFormula: 12 },
  unitsOfMeasure: 34,
  instances: {
    Item: 312, Operation: 48, WorkCenter: 16, Equipment: 42,
    categories: 15, OperationType: 8, WorkCenterType: 4, EquipmentType: 6, UnitConversion: 28,
  },
  boms: { total: 56, bomSteps: 168, bomLines: 412 },
  verification: { formulaPassRate: 97.5, formPassRate: 94.2 },
  governance: { activeTenants: 3, totalTenants: 5, recentSyncSuccessRate: 99.1 },
};

const OPERATIONS_STATS = {
  pendingApproval: 7,
  receiving: 3,
  pendingShipment: 12,
  stockAlerts: 5,
};

// ── B) BizOps 任务统计 ──────────────────────────────────────────

const TASK_STATISTICS = {
  pending: 18, inProgress: 12, overdueToday: 3, completedThisWeek: 27,
};

const TASK_TYPES = ['ORDER', 'PRODUCTION', 'WAREHOUSE', 'QUALITY'] as const;
const TASK_STATUSES = ['PENDING', 'CLAIMED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'] as const;
const PRIORITIES = ['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const;
const SOURCES = ['OMS', 'MES', 'WMS', 'QMS'] as const;
const TASK_TITLES = [
  '审核销售订单 SO-2026003', '处理出库单 OB-0412', '质量复检 QM-0088',
  '确认采购收货 PR-1102', '审批退货申请 RT-0034', '生产排程确认 SC-0055',
  '客户报价审批 QT-2201', '库存盘点差异处理 INV-012', '供应商资质复审 BP-009',
  '设备维保工单 WO-0078', '工艺参数变更 CR-0015', '发货物流跟踪 LG-0321',
  '应收账款催收 FIN-0042', '来料检验 IQC-0067', '成品出库复核 OB-0415',
  '客户投诉处理 CP-0023', 'BOM 变更审批 ECO-0011', '产线异常上报 EX-0008',
];

const TASKS = Array.from({ length: 18 }).map((_, i) => {
  const title = TASK_TITLES[i % TASK_TITLES.length]!;
  const taskType = TASK_TYPES[i % TASK_TYPES.length]!;
  const taskStatus = TASK_STATUSES[i % TASK_STATUSES.length]!;
  const priority = PRIORITIES[i % PRIORITIES.length]!;
  const source = SOURCES[i % SOURCES.length]!;
  return {
  id: `task-${i}`,
  title,
  description: `任务详细描述 — ${title}，需要及时处理。`,
  taskType,
  status: taskStatus,
  priority,
  assigneeId: i % 3 === 0 ? 'user-admin' : `user-${i % 5}`,
  sourceModule: source,
  sourceRef: `REF-${String(i + 100).padStart(5, '0')}`,
  sourceLabel: `${source}-${String(i + 1).padStart(4, '0')}`,
  dueAt: fmtDatetime(addDays(new Date(), i % 5 === 0 ? -1 : (i % 7) + 1)),
  isOverdue: i % 5 === 0,
  claimedAt: i % 2 === 0 ? fmtDatetime(addDays(new Date(), -2)) : undefined,
  startedAt: i % 3 === 0 ? fmtDatetime(addDays(new Date(), -1)) : undefined,
  completedAt: taskStatus === 'COMPLETED' ? fmtDatetime(addDays(new Date(), -1)) : undefined,
  createdAt: fmtDatetime(addDays(new Date(), -5 + (i % 4))),
  template: { name: `${taskType}审核模板`, code: `TPL-${taskType}` },
  timeline: [
    { id: `tl-${i}-0`, action: 'CREATED', actorName: '系统', createdAt: fmtDatetime(addDays(new Date(), -5 + (i % 4))) },
    ...(i % 2 === 0 ? [{ id: `tl-${i}-1`, action: 'CLAIMED', actorName: '张三', createdAt: fmtDatetime(addDays(new Date(), -2)) }] : []),
    ...(i % 3 === 0 ? [{ id: `tl-${i}-2`, action: 'STARTED', actorName: '张三', createdAt: fmtDatetime(addDays(new Date(), -1)) }] : []),
  ],
};});

// ── B) BizOps Dashboard Overview ─────────────────────────────────

const DASHBOARD_OVERVIEW = {
  activeTasks: 30,
  completedThisWeek: 27,
  totalThisWeek: 45,
  completionRate: 90.0,
  onTimeRate: 85.2,
  overdueTasks: 3,
  avgProcessingHours: 4.8,
  createdThisWeek: 38,
};

const TREND_DATA = Array.from({ length: 7 }).map((_, i) => ({
  date: fmtDate(addDays(new Date(), -6 + i)),
  created: 5 + Math.floor(Math.random() * 8),
  completed: 4 + Math.floor(Math.random() * 7),
  overdue: Math.floor(Math.random() * 3),
}));

const WORKLOAD_DATA = ['张三', '李四', '王五', '赵六', '陈七'].flatMap((name, ui) =>
  TASK_TYPES.map((type) => ({
    userId: `user-${ui}`,
    userName: name,
    taskType: type,
    activeCount: 2 + (ui % 4),
    overdueCount: ui % 3 === 0 ? 1 : 0,
  })),
);

// ── B) Performance Snapshot ──────────────────────────────────────

const PERFORMANCE_SNAPSHOT = {
  id: 'perf-001',
  tenantId: 'tenant-mock-001',
  userId: 'user-admin',
  periodType: 'WEEKLY',
  periodStart: fmtDate(addDays(new Date(), -7)),
  periodEnd: fmtDate(new Date()),
  totalTasks: 45,
  completedTasks: 38,
  completedOnTime: 32,
  overdueTasks: 6,
  completionRate: 84.4,
  onTimeRate: 84.2,
  avgProcessingHours: 4.8,
  computedAt: fmtDatetime(new Date()),
};

// ── Handler ──────────────────────────────────────────────────────

export function handleBizOps(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = ['/biz-ops', '/dashboard/stats', '/dashboard/operations', '/workbench', '/performance'];
  if (!patterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  // A) 主仪表盘
  if (url.includes('/dashboard/stats')) return buildMockResponse(config, DASHBOARD_STATS);
  if (url.includes('/dashboard/operations')) return buildMockResponse(config, OPERATIONS_STATS);

  // B) BizOps 任务 API
  if (url.includes('/tasks-statistics')) return buildMockResponse(config, TASK_STATISTICS);
  if (url.includes('/tasks-detail')) return buildMockResponse(config, TASKS[0]);
  if (url.includes('/tasks-transitions')) return buildMockResponse(config, [{ trigger: 'approve', label: '审批通过' }, { trigger: 'reject', label: '驳回' }]);
  if (url.includes('/tasks')) return buildMockResponse(config, paginate(TASKS, config.params));

  // B) Dashboard overview + trend + workload
  if (url.includes('/dashboard') || url.includes('/workbench')) {
    return buildMockResponse(config, {
      overview: DASHBOARD_OVERVIEW,
      trend: TREND_DATA,
      workload: WORKLOAD_DATA,
      recentTasks: TASKS.slice(0, 5),
    });
  }

  if (url.includes('/performance')) return buildMockResponse(config, PERFORMANCE_SNAPSHOT);

  return buildMockResponse(config, { overview: DASHBOARD_OVERVIEW, recentTasks: TASKS.slice(0, 5) });
}
