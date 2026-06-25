/** 归属类型 */
export type OwnershipType = 'TENANT' | 'PARTNER' | 'BRAND';

/** 订单成品标签同义转换 — 实体类型 */
export interface MarkStamp {
  id: string;
  businessPartnerId: string | null;
  businessPartnerName: string;
  businessPartnerBrandId: string | null;
  businessPartnerBrandName: string;
  ownership: OwnershipType;
  systemName: string;
  conversionName: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

/** 订单成品标签同义转换 — 表单值类型 */
export interface MarkStampFormValues {
  businessPartnerId: string | null;
  businessPartnerBrandId: string | null;
  ownership: OwnershipType;
  systemName: string;
  conversionName: string;
  isActive: boolean;
}

export const OWNERSHIP_OPTIONS: Array<{ label: string; value: OwnershipType }> = [
  { label: '租户', value: 'TENANT' },
  { label: '业务伙伴', value: 'PARTNER' },
  { label: '业务伙伴品牌', value: 'BRAND' },
];
