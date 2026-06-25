// ── Shared Enum/Option Constants ─────────────────────────────────────

export type EnumOption = { label: string; value: string | number };

/** 启用/停用状态 */
export const ENUM_STATUS: EnumOption[] = [
  { label: '启用', value: '1' },
  { label: '停用', value: '0' },
];

/** 配送方式 */
export const ENUM_DELIVERY_METHOD: EnumOption[] = [
  { label: '配送', value: 'DELIVERY' },
  { label: '自提', value: 'PICKUP' },
];

/** 价格执行标准 */
export const ENUM_PRICE_EXEC_STD: EnumOption[] = [
  { label: '含税', value: 'TAX_INCLUDED' },
  { label: '不含税', value: 'TAX_EXCLUDED' },
];
