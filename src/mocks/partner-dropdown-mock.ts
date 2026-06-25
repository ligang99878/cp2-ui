/**
 * 共享前端 Mock 下拉数据源
 *
 * 为纯前端 Drawer 表单提供下拉选项数据：
 * - 客户角色业务伙伴（客户品牌、标印的"所属客户/业务伙伴"下拉框用）
 * - 客户品牌（标印的"业务伙伴品牌"下拉框用）
 */

// ── 客户角色业务伙伴 ──────────────────────────────────────────────
export interface CustomerPartnerOption {
  id: string;
  code: string;
  name: string;
}

/** 角色为客户的业务伙伴（前端 mock，ID 与 customer-brand 种子数据对齐） */
export const CUSTOMER_PARTNERS: CustomerPartnerOption[] = [
  { id: 'bp_001', code: 'BPCU01', name: '中建幕墙' },
  { id: 'bp_002', code: 'BPCU02', name: '耀皮幕墙' },
  { id: 'bp_003', code: 'BPCU03', name: '江河创建' },
  { id: 'bp_004', code: 'BPCU04', name: '远大控股' },
  { id: 'bp_005', code: 'BPCU05', name: '方大建科' },
  { id: 'bp_006', code: 'BPCU06', name: '万科集团' },
  { id: 'bp_007', code: 'BPCU07', name: '保利发展' },
  { id: 'bp_008', code: 'BPCU08', name: '中建八局' },
  { id: 'bp_009', code: 'BPCU09', name: '绿城中国' },
  { id: 'bp_010', code: 'BPCU10', name: '龙湖集团' },
];

/** 根据 ID 查找业务伙伴名称 */
export function findPartnerName(id: string | null): string {
  if (!id) return '';
  return CUSTOMER_PARTNERS.find((p) => p.id === id)?.name ?? '';
}

// ── 客户品牌选项（按业务伙伴分组） ──────────────────────────────
export interface CustomerBrandOption {
  id: string;
  code: string;
  name: string;
  businessPartnerId: string;
}

/** 客户品牌列表（前端 mock，ID 与 mark-stamp 种子数据对齐） */
export const CUSTOMER_BRANDS_LIST: CustomerBrandOption[] = [
  { id: 'cb_seed_001', code: 'SYP-STD', name: '耀皮标准品牌', businessPartnerId: 'bp_002' },
  { id: 'cb_seed_002', code: 'SYP-PREM', name: '耀皮优选品牌', businessPartnerId: 'bp_002' },
  { id: 'cb_seed_003', code: 'VK-A', name: '万科集采品牌A', businessPartnerId: 'bp_006' },
  { id: 'cb_seed_004', code: 'VK-B', name: '万科集采品牌B', businessPartnerId: 'bp_006' },
  { id: 'cb_seed_005', code: 'BL-STD', name: '保利标准品牌', businessPartnerId: 'bp_007' },
  { id: 'cb_seed_006', code: 'LC-CUSTOM', name: '绿城定制品牌', businessPartnerId: 'bp_009' },
];

/** 根据 ID 查找客户品牌名称 */
export function findBrandName(id: string | null): string {
  if (!id) return '';
  return CUSTOMER_BRANDS_LIST.find((b) => b.id === id)?.name ?? '';
}

/** 根据业务伙伴 ID 获取其品牌列表 */
export function getBrandsByPartner(partnerId: string | null): CustomerBrandOption[] {
  if (!partnerId) return [];
  return CUSTOMER_BRANDS_LIST.filter((b) => b.businessPartnerId === partnerId);
}
