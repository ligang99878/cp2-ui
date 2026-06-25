import type { StampLibrary, StampLibraryFormValues } from './types';
import { computeStampCode, computeOwnership } from './types';

import { findPartnerName, findBrandName } from '@/mocks/partner-dropdown-mock';

const STORAGE_KEY = 'mdg:stamp-library:v2';

/** 模拟当前登录用户 */
const CURRENT_USER = '张三';

function genId(): string {
  return 'stl_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

// ── 种子数据 ─────────────────────────────────────────────────────
const SEED_DATA: StampLibrary[] = [
  {
    id: 'stl_seed_001', code: '1001', name: '标准标印',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    stampWidth: 30, stampHeight: 15, printPosition: 'RIGHT_BOTTOM',
    horizontalMargin: 30, verticalMargin: 30, mirror: 'NONE',
    ownership: 'TENANT', stampCode: '1001W30H15R30B30',
    attachments: [],
    isActive: true,
    createdBy: '张三', createdAt: '2026-01-10T08:00:00.000Z',
    updatedBy: '李四', updatedAt: '2026-05-01T10:00:00.000Z',
  },
  {
    id: 'stl_seed_002', code: '1002', name: '大尺寸标印',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    stampWidth: 50, stampHeight: 25, printPosition: 'LEFT_TOP',
    horizontalMargin: 20, verticalMargin: 20, mirror: 'MIRROR_X',
    ownership: 'TENANT', stampCode: '1002W50H25L20T20X',
    attachments: [{ name: '标印样式图.pdf', url: '#', size: 204800 }],
    isActive: true,
    createdBy: '张三', createdAt: '2026-01-15T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-02T10:00:00.000Z',
  },
  {
    id: 'stl_seed_003', code: '2001', name: '万科专用标印',
    businessPartnerId: 'bp_006', businessPartnerName: '万科集团',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    stampWidth: 40, stampHeight: 20, printPosition: 'RIGHT_TOP',
    horizontalMargin: 25, verticalMargin: 15, mirror: 'NONE',
    ownership: 'PARTNER', stampCode: '2001W40H20R25T15',
    attachments: [],
    isActive: true,
    createdBy: '王五', createdAt: '2026-02-01T08:00:00.000Z',
    updatedBy: '王五', updatedAt: '2026-05-03T10:00:00.000Z',
  },
  {
    id: 'stl_seed_004', code: '2002', name: '万科品牌标印',
    businessPartnerId: 'bp_006', businessPartnerName: '万科集团',
    businessPartnerBrandId: 'cb_seed_003', businessPartnerBrandName: '万科集采品牌A',
    stampWidth: 35, stampHeight: 18, printPosition: 'LEFT_BOTTOM',
    horizontalMargin: 30, verticalMargin: 20, mirror: 'MIRROR_Y',
    ownership: 'BRAND', stampCode: '2002W35H18L30B20Y',
    attachments: [{ name: '品牌标印规范.pdf', url: '#', size: 512000 }, { name: '印刷要求.docx', url: '#', size: 102400 }],
    isActive: true,
    createdBy: '王五', createdAt: '2026-02-10T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-04T10:00:00.000Z',
  },
  {
    id: 'stl_seed_005', code: '3001', name: '保利夹胶标印',
    businessPartnerId: 'bp_007', businessPartnerName: '保利发展',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    stampWidth: 45, stampHeight: 22, printPosition: 'LEFT_BOTTOM',
    horizontalMargin: 15, verticalMargin: 25, mirror: 'NONE',
    ownership: 'PARTNER', stampCode: '3001W45H22L15B25',
    attachments: [],
    isActive: false,
    createdBy: '李四', createdAt: '2026-03-01T08:00:00.000Z',
    updatedBy: '李四', updatedAt: '2026-05-05T10:00:00.000Z',
  },
  {
    id: 'stl_seed_006', code: '1003', name: 'Low-E专用标印',
    businessPartnerId: null, businessPartnerName: '',
    businessPartnerBrandId: null, businessPartnerBrandName: '',
    stampWidth: 28, stampHeight: 14, printPosition: 'RIGHT_TOP',
    horizontalMargin: 35, verticalMargin: 18, mirror: 'MIRROR_X',
    ownership: 'TENANT', stampCode: '1003W28H14R35T18X',
    attachments: [{ name: 'Low-E标印说明.pdf', url: '#', size: 307200 }],
    isActive: true,
    createdBy: '张三', createdAt: '2026-03-15T08:00:00.000Z',
    updatedBy: '张三', updatedAt: '2026-05-06T10:00:00.000Z',
  },
];

// ── CRUD 函数 ────────────────────────────────────────────────────

export function loadAll(): StampLibrary[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
    return [...SEED_DATA];
  }
  try {
    return JSON.parse(raw) as StampLibrary[];
  } catch {
    return [...SEED_DATA];
  }
}

export function saveAll(list: StampLibrary[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function insertOne(input: StampLibraryFormValues): StampLibrary {
  const list = loadAll();
  const now = new Date().toISOString();
  const entity: StampLibrary = {
    id: genId(),
    ...input,
    businessPartnerName: findPartnerName(input.businessPartnerId),
    businessPartnerBrandName: findBrandName(input.businessPartnerBrandId),
    ownership: computeOwnership(input.businessPartnerId, input.businessPartnerBrandId),
    attachments: [],
    stampCode: computeStampCode(
      input.code, input.stampWidth, input.stampHeight,
      input.printPosition, input.horizontalMargin, input.verticalMargin, input.mirror,
    ),
    createdBy: CURRENT_USER,
    createdAt: now,
    updatedBy: CURRENT_USER,
    updatedAt: now,
  };
  list.push(entity);
  saveAll(list);
  return entity;
}

export function updateOne(id: string, patch: Partial<StampLibraryFormValues>): StampLibrary | null {
  const list = loadAll();
  const idx = list.findIndex((item) => item.id === id);
  if (idx < 0) return null;
  const existing = list[idx]!;
  const namePatch: Partial<StampLibrary> = {};
  if ('businessPartnerId' in patch) {
    namePatch.businessPartnerName = findPartnerName(patch.businessPartnerId ?? null);
  }
  if ('businessPartnerBrandId' in patch) {
    namePatch.businessPartnerBrandName = findBrandName(patch.businessPartnerBrandId ?? null);
  }
  // 重新计算标印码
  const merged = { ...existing, ...patch };
  const stampCode = computeStampCode(
    merged.code ?? existing.code,
    merged.stampWidth ?? existing.stampWidth,
    merged.stampHeight ?? existing.stampHeight,
    merged.printPosition ?? existing.printPosition,
    merged.horizontalMargin ?? existing.horizontalMargin,
    merged.verticalMargin ?? existing.verticalMargin,
    merged.mirror ?? existing.mirror,
  );
  const updated: StampLibrary = {
    ...existing, ...patch, ...namePatch,
    ownership: computeOwnership(merged.businessPartnerId ?? existing.businessPartnerId, merged.businessPartnerBrandId ?? existing.businessPartnerBrandId),
    stampCode,
    updatedBy: CURRENT_USER,
    updatedAt: new Date().toISOString(),
  };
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

export function isCodeDuplicated(code: string, excludeId?: string): boolean {
  const list = loadAll();
  return list.some((item) => item.code === code && item.id !== excludeId);
}

export function resetSeeds(): StampLibrary[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
  return [...SEED_DATA];
}
