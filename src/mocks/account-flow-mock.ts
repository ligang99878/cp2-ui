/**
 * 账户流水模拟数据（前端独立运行用）
 *
 * 数据来源：localStorage
 * 用途：后端接口未就绪时，前端页面展示用
 */

// ── Storage Key ─────────────────────────────────────────────────
const STORAGE_KEY = 'mdg:account-flows:v1';

// ── Types ───────────────────────────────────────────────────────

export interface AccountFlow {
  id: string;
  flowNo: string;
  partnerName: string;
  accountType: 'CREDIT' | 'SAVINGS';
  flowType: 'ORDER' | 'ADJUST' | 'FREEZE' | 'UNFREEZE';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  frozenBefore: number;
  frozenAfter: number;
  linkedOrderFlow: string | null;
  remark: string | null;
  attachmentCount: number;
  operator: string;
  createdAt: string;
}

// ── Seed Data (15 条，穷举所有枚举组合) ─────────────────────────

const SEED_DATA: AccountFlow[] = [
  {
    id: 'af_001', flowNo: 'ZH202605210005', partnerName: '广州天河贸易有限公司',
    accountType: 'SAVINGS', flowType: 'ORDER', amount: -8200,
    balanceBefore: 136700, balanceAfter: 128500, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: 'LS202605210002', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-21T16:42:18Z',
  },
  {
    id: 'af_002', flowNo: 'ZH202605210004', partnerName: '广州天河贸易有限公司',
    accountType: 'SAVINGS', flowType: 'ADJUST', amount: 50000,
    balanceBefore: 86700, balanceAfter: 136700, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: null, remark: '储蓄金充值（业务员代收）', attachmentCount: 1,
    operator: '李四', createdAt: '2026-05-21T14:20:00Z',
  },
  {
    id: 'af_003', flowNo: 'ZH202605210003', partnerName: '深圳市星辉电子有限公司',
    accountType: 'CREDIT', flowType: 'ORDER', amount: -30000,
    balanceBefore: 590000, balanceAfter: 560000, frozenBefore: 100000, frozenAfter: 100000,
    linkedOrderFlow: 'LS202605210001', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-21T11:30:00Z',
  },
  {
    id: 'af_004', flowNo: 'ZH202605210002', partnerName: '深圳市星辉电子有限公司',
    accountType: 'CREDIT', flowType: 'FREEZE', amount: 50000,
    balanceBefore: 590000, balanceAfter: 590000, frozenBefore: 50000, frozenAfter: 100000,
    linkedOrderFlow: null, remark: '订单预占冻结', attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-21T10:15:00Z',
  },
  {
    id: 'af_005', flowNo: 'ZH202605210001', partnerName: '深圳市星辉电子有限公司',
    accountType: 'CREDIT', flowType: 'ADJUST', amount: 200000,
    balanceBefore: 390000, balanceAfter: 590000, frozenBefore: 50000, frozenAfter: 50000,
    linkedOrderFlow: null, remark: '信用金额度上调: 300000 → 500000', attachmentCount: 2,
    operator: '张三', createdAt: '2026-05-21T09:00:00Z',
  },
  {
    id: 'af_006', flowNo: 'ZH202605200007', partnerName: '北京华信物流有限公司',
    accountType: 'SAVINGS', flowType: 'ORDER', amount: -4500,
    balanceBefore: 94500, balanceAfter: 90000, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: 'LS202605200005', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-20T17:45:00Z',
  },
  {
    id: 'af_007', flowNo: 'ZH202605200006', partnerName: '北京华信物流有限公司',
    accountType: 'SAVINGS', flowType: 'ADJUST', amount: 20000,
    balanceBefore: 74500, balanceAfter: 94500, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: null, remark: '储蓄金充值', attachmentCount: 0,
    operator: '李四', createdAt: '2026-05-20T15:30:00Z',
  },
  {
    id: 'af_008', flowNo: 'ZH202605200005', partnerName: '上海明远商贸有限公司',
    accountType: 'CREDIT', flowType: 'UNFREEZE', amount: 15000,
    balanceBefore: 450000, balanceAfter: 450000, frozenBefore: 65000, frozenAfter: 50000,
    linkedOrderFlow: null, remark: '风控解除，释放冻结额度', attachmentCount: 0,
    operator: '李四', createdAt: '2026-05-20T14:00:00Z',
  },
  {
    id: 'af_009', flowNo: 'ZH202605200004', partnerName: '上海明远商贸有限公司',
    accountType: 'SAVINGS', flowType: 'ORDER', amount: -1500,
    balanceBefore: 52500, balanceAfter: 51000, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: 'LS202605200004', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-20T11:20:00Z',
  },
  {
    id: 'af_010', flowNo: 'ZH202605200003', partnerName: '上海明远商贸有限公司',
    accountType: 'SAVINGS', flowType: 'ADJUST', amount: -3000,
    balanceBefore: 55500, balanceAfter: 52500, frozenBefore: 0, frozenAfter: 0,
    linkedOrderFlow: null, remark: '储蓄金扣减（错账冲销）', attachmentCount: 1,
    operator: '王五', createdAt: '2026-05-20T10:00:00Z',
  },
  {
    id: 'af_011', flowNo: 'ZH202605200002', partnerName: '杭州智联科技股份有限公司',
    accountType: 'CREDIT', flowType: 'ORDER', amount: 12000,
    balanceBefore: 788000, balanceAfter: 800000, frozenBefore: 80000, frozenAfter: 80000,
    linkedOrderFlow: 'LS202605200003', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-20T09:30:00Z',
  },
  {
    id: 'af_012', flowNo: 'ZH202605200001', partnerName: '杭州智联科技股份有限公司',
    accountType: 'CREDIT', flowType: 'UNFREEZE', amount: 80000,
    balanceBefore: 788000, balanceAfter: 788000, frozenBefore: 160000, frozenAfter: 80000,
    linkedOrderFlow: null, remark: '释放冻结额度', attachmentCount: 0,
    operator: '李四', createdAt: '2026-05-20T09:00:00Z',
  },
  {
    id: 'af_013', flowNo: 'ZH202605190003', partnerName: '杭州智联科技股份有限公司',
    accountType: 'CREDIT', flowType: 'ADJUST', amount: -100000,
    balanceBefore: 888000, balanceAfter: 788000, frozenBefore: 160000, frozenAfter: 160000,
    linkedOrderFlow: null, remark: '信用金额度下调: 1100000 → 1000000', attachmentCount: 1,
    operator: '张三', createdAt: '2026-05-19T16:00:00Z',
  },
  {
    id: 'af_014', flowNo: 'ZH202605190002', partnerName: '成都锐景信息技术有限公司',
    accountType: 'CREDIT', flowType: 'ORDER', amount: -25000,
    balanceBefore: 425000, balanceAfter: 400000, frozenBefore: 30000, frozenAfter: 30000,
    linkedOrderFlow: 'LS202605190001', remark: null, attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-19T14:30:00Z',
  },
  {
    id: 'af_015', flowNo: 'ZH202605190001', partnerName: '成都锐景信息技术有限公司',
    accountType: 'CREDIT', flowType: 'FREEZE', amount: 30000,
    balanceBefore: 425000, balanceAfter: 425000, frozenBefore: 0, frozenAfter: 30000,
    linkedOrderFlow: null, remark: '订单预占冻结', attachmentCount: 0,
    operator: '系统', createdAt: '2026-05-19T10:00:00Z',
  },
];

// ── CRUD ────────────────────────────────────────────────────────

function loadAll(): AccountFlow[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
    return [...SEED_DATA];
  }
  try {
    return JSON.parse(raw) as AccountFlow[];
  } catch {
    return [...SEED_DATA];
  }
}

/** 获取全部流水（按时间倒序） */
export function getAll(): AccountFlow[] {
  const list = loadAll();
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/** 追加一条流水 */
export function appendOne(flow: Omit<AccountFlow, 'id'>): AccountFlow {
  const list = loadAll();
  const newFlow: AccountFlow = {
    ...flow,
    id: 'af_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4),
  };
  list.push(newFlow);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  return newFlow;
}
