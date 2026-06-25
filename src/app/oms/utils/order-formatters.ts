/**
 * 订单列表页格式化工具函数
 */

/** 货币格式化: null → '-', 数字 → '¥12,345.00' */
export function formatCurrencyText(value: unknown): string {
  if (value == null || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 数量+单位合并文本 */
export function formatQuantityWithUnitText(value: unknown, unit: unknown): string {
  if (value == null || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  const unitStr = unit ? ` ${unit}` : '';
  return `${num.toLocaleString('zh-CN')}${unitStr}`;
}

/** JSON 字段概要文本 */
export function formatJsonSummaryText(value: unknown): string {
  if (!value) return '-';
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (typeof parsed === 'object' && parsed !== null) {
        const entries = Object.entries(parsed);
        return entries.map(([k, v]) => `${k}:${v}`).join(', ');
      }
      return String(parsed);
    } catch {
      return String(value).slice(0, 30);
    }
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value);
    return entries.map(([k, v]) => `${k}:${v}`).join(', ');
  }
  return '-';
}
