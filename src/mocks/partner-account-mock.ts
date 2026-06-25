/**
 * 伙伴账户模拟数据（前端独立运行用）
 *
 * 数据来源：localStorage
 * 用途：后端接口未就绪时，前端页面展示用
 */

import type { PartnerAccount, AccountStatistics } from '@/hooks/finance-types';

// ── Storage Key ─────────────────────────────────────────────────
const STORAGE_KEY = 'mdg:partner-accounts:v1';

// ── ID Generator ────────────────────────────────────────────────
function genId(): string {
  return 'pa_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

// ── Seed Data (12 条，匹配截图) ─────────────────────────────────
const SEED_DATA: PartnerAccount[] = [
  {
    id: 'pa_001',
    partnerId: 'bp_001',
    partnerName: '中建幕墙',
    accountType: 'CREDIT',
    status: 'ENABLED',
    creditLimit: 500000,
    balance: 320000,
    frozenAmount: 50000,
    availableBalance: 270000,
    currency: 'CNY',
    createdBy: '张三',
    createdAt: '2025-06-10T09:30:00Z',
    updatedBy: '李四',
    updatedAt: '2026-05-18T14:20:00Z',
  },
  {
    id: 'pa_002',
    partnerId: 'bp_001',
    partnerName: '中建幕墙',
    accountType: 'SAVINGS',
    status: 'ENABLED',
    creditLimit: null,
    balance: 180000,
    frozenAmount: 20000,
    availableBalance: 160000,
    currency: 'CNY',
    createdBy: '张三',
    createdAt: '2025-06-10T14:15:00Z',
    updatedBy: '李四',
    updatedAt: '2026-05-15T10:30:00Z',
  },
  {
    id: 'pa_003',
    partnerId: 'bp_002',
    partnerName: '耀皮幕墙',
    accountType: 'CREDIT',
    status: 'ENABLED',
    creditLimit: 800000,
    balance: 560000,
    frozenAmount: 100000,
    availableBalance: 460000,
    currency: 'CNY',
    createdBy: '王五',
    createdAt: '2025-07-01T10:00:00Z',
    updatedBy: '王五',
    updatedAt: '2026-05-20T09:45:00Z',
  },
  {
    id: 'pa_004',
    partnerId: 'bp_002',
    partnerName: '耀皮幕墙',
    accountType: 'SAVINGS',
    status: 'ENABLED',
    creditLimit: null,
    balance: 95000,
    frozenAmount: 10000,
    availableBalance: 85000,
    currency: 'CNY',
    createdBy: '王五',
    createdAt: '2025-07-01T10:30:00Z',
    updatedBy: '赵六',
    updatedAt: '2026-05-19T16:20:00Z',
  },
  {
    id: 'pa_005',
    partnerId: 'bp_003',
    partnerName: '江河创建',
    accountType: 'CREDIT',
    status: 'ENABLED',
    creditLimit: 600000,
    balance: 420000,
    frozenAmount: 80000,
    availableBalance: 340000,
    currency: 'CNY',
    createdBy: '李四',
    createdAt: '2025-08-15T08:30:00Z',
    updatedBy: '李四',
    updatedAt: '2026-05-22T11:10:00Z',
  },
  {
    id: 'pa_006',
    partnerId: 'bp_003',
    partnerName: '江河创建',
    accountType: 'SAVINGS',
    status: 'DISABLED',
    creditLimit: null,
    balance: 52700,
    frozenAmount: 52200,
    availableBalance: 500,
    currency: 'CNY',
    createdBy: '李四',
    createdAt: '2025-08-15T09:00:00Z',
    updatedBy: '张三',
    updatedAt: '2026-04-10T14:30:00Z',
  },
  {
    id: 'pa_007',
    partnerId: 'bp_004',
    partnerName: '远大控股',
    accountType: 'CREDIT',
    status: 'ENABLED',
    creditLimit: 400000,
    balance: 280000,
    frozenAmount: 60000,
    availableBalance: 220000,
    currency: 'CNY',
    createdBy: '赵六',
    createdAt: '2025-09-20T13:45:00Z',
    updatedBy: '赵六',
    updatedAt: '2026-05-25T08:50:00Z',
  },
  {
    id: 'pa_008',
    partnerId: 'bp_004',
    partnerName: '远大控股',
    accountType: 'SAVINGS',
    status: 'ENABLED',
    creditLimit: null,
    balance: 78000,
    frozenAmount: null,
    availableBalance: 78000,
    currency: 'CNY',
    createdBy: '赵六',
    createdAt: '2025-09-20T14:00:00Z',
    updatedBy: '王五',
    updatedAt: '2026-05-21T15:40:00Z',
  },
  {
    id: 'pa_009',
    partnerId: 'bp_005',
    partnerName: '方大建科',
    accountType: 'CREDIT',
    status: 'DISABLED',
    creditLimit: 300000,
    balance: 150000,
    frozenAmount: 150000,
    availableBalance: 0,
    currency: 'CNY',
    createdBy: '张三',
    createdAt: '2025-10-05T10:20:00Z',
    updatedBy: '张三',
    updatedAt: '2026-03-28T09:15:00Z',
  },
  {
    id: 'pa_010',
    partnerId: 'bp_005',
    partnerName: '方大建科',
    accountType: 'SAVINGS',
    status: 'DISABLED',
    creditLimit: null,
    balance: 35000,
    frozenAmount: null,
    availableBalance: 35000,
    currency: 'CNY',
    createdBy: '张三',
    createdAt: '2025-10-05T10:30:00Z',
    updatedBy: '李四',
    updatedAt: '2026-02-15T11:00:00Z',
  },
  {
    id: 'pa_011',
    partnerId: 'bp_006',
    partnerName: '万科集团',
    accountType: 'CREDIT',
    status: 'ENABLED',
    creditLimit: 800000,
    balance: 590000,
    frozenAmount: 20000,
    availableBalance: 570000,
    currency: 'CNY',
    createdBy: '王五',
    createdAt: '2025-11-12T15:00:00Z',
    updatedBy: '赵六',
    updatedAt: '2026-05-28T17:30:00Z',
  },
  {
    id: 'pa_012',
    partnerId: 'bp_006',
    partnerName: '万科集团',
    accountType: 'SAVINGS',
    status: 'ENABLED',
    creditLimit: null,
    balance: 20000,
    frozenAmount: null,
    availableBalance: 20000,
    currency: 'CNY',
    createdBy: '王五',
    createdAt: '2025-11-12T15:30:00Z',
    updatedBy: '王五',
    updatedAt: '2026-05-26T10:20:00Z',
  },
];

// ── CRUD Functions ──────────────────────────────────────────────

export function loadAll(): PartnerAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
      return [...SEED_DATA];
    }
    return JSON.parse(raw) as PartnerAccount[];
  } catch {
    return [...SEED_DATA];
  }
}

export function saveAll(list: PartnerAccount[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function insertOne(input: Partial<PartnerAccount>): PartnerAccount {
  const list = loadAll();
  const now = new Date().toISOString();
  const record: PartnerAccount = {
    id: genId(),
    partnerId: input.partnerId ?? '',
    partnerName: input.partnerName ?? '',
    accountType: input.accountType ?? 'CREDIT',
    balance: input.balance ?? 0,
    creditLimit: input.creditLimit ?? null,
    frozenAmount: input.frozenAmount ?? null,
    availableBalance: input.availableBalance ?? null,
    currency: 'CNY',
    status: 'ENABLED',
    createdBy: input.createdBy ?? '当前用户',
    createdAt: now,
    updatedBy: input.updatedBy ?? '当前用户',
    updatedAt: now,
  };
  list.push(record);
  saveAll(list);
  return record;
}

export function updateOne(id: string, patch: Partial<PartnerAccount>): PartnerAccount | null {
  const list = loadAll();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const existing = list[idx];
  if (!existing) return null;
  const updated: PartnerAccount = {
    ...existing,
    ...patch,
    id: existing.id,
    partnerId: existing.partnerId,
    partnerName: existing.partnerName,
    accountType: existing.accountType,
    balance: existing.balance,
    currency: existing.currency,
    status: existing.status,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  saveAll(list);
  return updated;
}

export function removeMany(ids: string[]): number {
  const list = loadAll();
  const filtered = list.filter((item) => !ids.includes(item.id));
  const count = list.length - filtered.length;
  saveAll(filtered);
  return count;
}

export function setActive(ids: string[], isActive: boolean): number {
  const list = loadAll();
  let count = 0;
  for (const item of list) {
    if (ids.includes(item.id)) {
      item.status = isActive ? 'ENABLED' : 'DISABLED';
      item.updatedAt = new Date().toISOString();
      count++;
    }
  }
  saveAll(list);
  return count;
}

// ── Statistics ──────────────────────────────────────────────────

export function getStatistics(): AccountStatistics {
  const list = loadAll();
  const enabledList = list.filter((item) => item.status === 'ENABLED');
  const creditList = list.filter((item) => item.accountType === 'CREDIT');
  const savingsList = list.filter((item) => item.accountType === 'SAVINGS');

  return {
    totalAccounts: list.length,
    totalCredit: creditList.length,
    totalSavings: savingsList.length,
    activeAccounts: enabledList.length,
    activeCredit: enabledList.filter((item) => item.accountType === 'CREDIT').length,
    activeSavings: enabledList.filter((item) => item.accountType === 'SAVINGS').length,
    frozenCreditAmount: creditList.reduce((sum, item) => sum + (item.frozenAmount ?? 0), 0),
    frozenSavingsAmount: savingsList.reduce((sum, item) => sum + (item.frozenAmount ?? 0), 0),
    savingsBalance: savingsList.reduce((sum, item) => sum + item.balance, 0),
    savingsBalance7DaysAgo: savingsList.reduce((sum, item) => sum + item.balance, 0),
    creditBalance: creditList.reduce((sum, item) => sum + item.balance, 0),
    totalCreditLimit: creditList.reduce((sum, item) => sum + (item.creditLimit ?? 0), 0),
  };
}

export function resetSeeds(): PartnerAccount[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
  return [...SEED_DATA];
}
