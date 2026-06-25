/** 打印位置 */
export type PrintPosition = 'LEFT_TOP' | 'LEFT_BOTTOM' | 'RIGHT_TOP' | 'RIGHT_BOTTOM';

/** 镜向 */
export type MirrorType = 'NONE' | 'MIRROR_X' | 'MIRROR_Y';

/** 归属类型 */
export type OwnershipType = 'TENANT' | 'PARTNER' | 'BRAND';

/** 附件 */
export interface Attachment {
  name: string;
  url: string;
  size: number;
}

// ── 选项常量 ─────────────────────────────────────────────────────

export const PRINT_POSITION_OPTIONS: Array<{ label: string; value: PrintPosition }> = [
  { label: '左上', value: 'LEFT_TOP' },
  { label: '左下', value: 'LEFT_BOTTOM' },
  { label: '右上', value: 'RIGHT_TOP' },
  { label: '右下', value: 'RIGHT_BOTTOM' },
];

export const MIRROR_OPTIONS: Array<{ label: string; value: MirrorType }> = [
  { label: '不镜向', value: 'NONE' },
  { label: '水平镜向-X', value: 'MIRROR_X' },
  { label: '垂直镜向-Y', value: 'MIRROR_Y' },
];

export const OWNERSHIP_OPTIONS: Array<{ label: string; value: OwnershipType }> = [
  { label: '租户', value: 'TENANT' },
  { label: '业务伙伴', value: 'PARTNER' },
  { label: '业务伙伴品牌', value: 'BRAND' },
];

// ── 实体类型 ─────────────────────────────────────────────────────

/** 标印库 — 实体类型 */
export interface StampLibrary {
  id: string;
  code: string;
  name: string;
  businessPartnerId: string | null;
  businessPartnerName: string;
  businessPartnerBrandId: string | null;
  businessPartnerBrandName: string;
  stampWidth: number;
  stampHeight: number;
  printPosition: PrintPosition;
  horizontalMargin: number;
  verticalMargin: number;
  mirror: MirrorType;
  ownership: OwnershipType;
  stampCode: string;
  attachments: Attachment[];
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

/** 标印库 — 表单值类型（新建/编辑抽屉） */
export interface StampLibraryFormValues {
  code: string;
  name: string;
  businessPartnerId: string | null;
  businessPartnerBrandId: string | null;
  stampWidth: number;
  stampHeight: number;
  printPosition: PrintPosition;
  horizontalMargin: number;
  verticalMargin: number;
  mirror: MirrorType;
  isActive: boolean;
  attachments: Attachment[];
}

/** 根据业务伙伴+品牌自动计算归属 */
export function computeOwnership(partnerId: string | null, brandId: string | null): OwnershipType {
  if (partnerId && brandId) return 'BRAND';
  if (partnerId) return 'PARTNER';
  return 'TENANT';
}

// ── 标印码计算 ───────────────────────────────────────────────────

const H_POS_MAP: Record<PrintPosition, string> = {
  LEFT_TOP: 'L',
  LEFT_BOTTOM: 'L',
  RIGHT_TOP: 'R',
  RIGHT_BOTTOM: 'R',
};

const V_POS_MAP: Record<PrintPosition, string> = {
  LEFT_TOP: 'T',
  LEFT_BOTTOM: 'B',
  RIGHT_TOP: 'T',
  RIGHT_BOTTOM: 'B',
};

/** 根据标印参数生成标印码 */
export function computeStampCode(
  code: string,
  width: number,
  height: number,
  position: PrintPosition,
  hMargin: number,
  vMargin: number,
  mirror: MirrorType,
): string {
  const hCode = H_POS_MAP[position];
  const vCode = V_POS_MAP[position];
  let result = `${code}W${width}H${height}${hCode}${hMargin}${vCode}${vMargin}`;
  if (mirror === 'MIRROR_X') result += 'X';
  if (mirror === 'MIRROR_Y') result += 'Y';
  return result;
}
