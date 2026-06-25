/**
 * 订单详情页步骤条工具函数
 */

// 步骤数据类型
export interface StepItem {
  key: string;
  label: string;
  status: 'completed' | 'active' | 'pending';
  progress?: string;
  patchCount?: number;
}
export type StepEntry = StepItem | StepItem[];

// 固定步骤
const FIXED_PREFIX: StepItem[] = [
  { key: 'pending_submission', label: '待提交', status: 'completed' },
  { key: 'confirmed_production', label: '待确认生产', status: 'completed' },
];

const FIXED_SUFFIX: StepItem[] = [
  { key: 'pending_sort', label: '待分拣', status: 'pending' },
  { key: 'pending_pickup', label: '待提货', status: 'pending' },
  { key: 'picked_up', label: '已提货', status: 'pending' },
  { key: 'completed', label: '完成', status: 'pending' },
];

/** 根据订单状态构建步骤数据 */
export function buildSteps(orderStatus: string): StepEntry[] {
  const allSteps: StepEntry[] = [
    ...FIXED_PREFIX,
    { key: 'ready_production', label: '准备生产', status: 'pending' as const },
    { key: 'production_complete', label: '生产完成', status: 'pending' as const },
    ...FIXED_SUFFIX,
  ];

  const statusToIndex: Record<string, number> = {
    DRAFT: 0, REJECTED: 0,
    PENDING: 0,
    PRODUCTION_CONFIRM: 1,
    PREPARING: 2, PRODUCING: 2, PRODUCED: 2, WAREHOUSED: 2,
    PENDING_SORT: 4,
    PENDING_SHIP: 5, SHIPPED: 5,
    RECEIVED: 6,
    COMPLETED: 7, ARCHIVED: 7,
    VOIDED: -1,
  };

  const activeIdx = statusToIndex[orderStatus] ?? 0;

  return allSteps.map((entry, i) => {
    if (Array.isArray(entry)) {
      return entry.map(item => ({
        ...item,
        status: i < activeIdx ? 'completed' as const : i === activeIdx ? 'active' as const : 'pending' as const,
      }));
    }
    return {
      ...entry,
      status: i < activeIdx ? 'completed' as const : i === activeIdx ? 'active' as const : 'pending' as const,
    };
  });
}
