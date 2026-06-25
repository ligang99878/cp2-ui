import type { MarkStamp, MarkStampFormValues } from './types';

import { findPartnerName, findBrandName } from '@/mocks/partner-dropdown-mock';

const STORAGE_KEY = 'mdg:mark-stamps:v2';

/** 模拟当前登录用户 */
const CURRENT_USER = '张三';

function genId(): string {
  return 'mks_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

// ── 种子数据 ─────────────────────────────────────────────────────
const SEED_DATA: MarkStamp[] = [
  {
    id: 'mks_seed_001',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    ownership: 'TENANT', systemName: '5mm白玻', conversionName: '5mm透明浮法玻璃',
    isActive: true, createdBy: '张三', createdAt: '2026-01-10T08:00:00.000Z',
    updatedBy: '李四', updatedAt: '2026-05-01T10:00:00.000Z',
  },
  {
    id: 'mks_seed_002',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    ownership: 'TENANT', systemName: '6mmLow-E', conversionName: '6mm低辐射镀膜玻璃',
    isActive: true, createdBy: '张三', createdAt: '2026-01-15T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-02T10:00:00.000Z',
  },
  {
    id: 'mks_seed_003',
    businessPartnerId: 'bp_006', businessPartnerName: '万科集团',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    ownership: 'PARTNER', systemName: '8mm钢化', conversionName: '8mm钢化安全玻璃',
    isActive: true, createdBy: '王五', createdAt: '2026-02-01T08:00:00.000Z',
    updatedBy: '王五', updatedAt: '2026-05-03T10:00:00.000Z',
  },
  {
    id: 'mks_seed_004',
    businessPartnerId: 'bp_006', businessPartnerName: '万科集团',
    businessPartnerBrandId: 'cb_seed_003', businessPartnerBrandName: '万科集采品牌A',
    ownership: 'BRAND', systemName: '5+12A+5中空', conversionName: '5mm+12mm空气层+5mm中空玻璃',
    isActive: true, createdBy: '王五', createdAt: '2026-02-10T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-04T10:00:00.000Z',
  },
  {
    id: 'mks_seed_005',
    businessPartnerId: 'bp_007', businessPartnerName: '保利发展',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    ownership: 'PARTNER', systemName: '6+6夹胶', conversionName: '6mm+6mm夹层安全玻璃',
    isActive: false, createdBy: '李四', createdAt: '2026-03-01T08:00:00.000Z',
    updatedBy: '李四', updatedAt: '2026-05-05T10:00:00.000Z',
  },
  {
    id: 'mks_seed_006',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    ownership: 'TENANT', systemName: '10mm白玻', conversionName: '10mm透明浮法玻璃',
    isActive: true, createdBy: '张三', createdAt: '2026-03-15T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-06T10:00:00.000Z',
  },
];

// ── CRUD 函数 ────────────────────────────────────────────────────

export function loadAll(): MarkStamp[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
    return [...SEED_DATA];
  }
  try {
    return JSON.parse(raw) as MarkStamp[];
  } catch {
    return [...SEED_DATA];
  }
}

export function saveAll(list: MarkStamp[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function insertOne(input: MarkStampFormValues): MarkStamp {
  const list = loadAll();
  const now = new Date().toISOString();
  const entity: MarkStamp = {
    id: genId(),
    ...input,
    businessPartnerName: findPartnerName(input.businessPartnerId),
    businessPartnerBrandName: findBrandName(input.businessPartnerBrandId),
    createdBy: CURRENT_USER,
    createdAt: now,
    updatedBy: CURRENT_USER,
    updatedAt: now,
  };
  list.push(entity);
  saveAll(list);
  return entity;
}

export function updateOne(id: string, patch: Partial<MarkStampFormValues>): MarkStamp | null {
  const list = loadAll();
  const idx = list.findIndex((item) => item.id === id);
  if (idx < 0) return null;
  const existing = list[idx]!;
  const namePatch: Partial<MarkStamp> = {};
  if ('businessPartnerId' in patch) {
    namePatch.businessPartnerName = findPartnerName(patch.businessPartnerId ?? null);
  }
  if ('businessPartnerBrandId' in patch) {
    namePatch.businessPartnerBrandName = findBrandName(patch.businessPartnerBrandId ?? null);
  }
  const updated: MarkStamp = { ...existing, ...patch, ...namePatch, updatedBy: CURRENT_USER, updatedAt: new Date().toISOString() };
  list[idx] = updated;
  saveAll(list);
  return updated;
}

export function removeMany(ids: string[]): number {
  const list = loadAll();
  const idSet = new Set(ids);
  const filtered = list.filter((item) => !idSet.has(item.id));
  const removed = list.length - filtered.length;
  saveAll(filtered);
  return removed;
}

export function setActive(ids: string[], isActive: boolean): number {
  const list = loadAll();
  const idSet = new Set(ids);
  let count = 0;
  for (const item of list) {
    if (idSet.has(item.id)) {
      item.isActive = isActive;
      item.updatedBy = CURRENT_USER;
      item.updatedAt = new Date().toISOString();
      count++;
    }
  }
  saveAll(list);
  return count;
}

export function resetSeeds(): MarkStamp[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
  return [...SEED_DATA];
}
