/**
 * 优先级展示工具函数 — 统一管理优先级数值→标签/颜色的转换逻辑
 */

/** 将数值优先级（0-3）转换为中文标签（向后兼容） */
export function getPriorityLabel(priority: number): string {
  if (priority >= 3) return '明日必产';
  if (priority >= 2) return '后日必产';
  if (priority >= 1) return '优先';
  return '其他';
}

/** 根据距必须开工天数映射中文标签 */
export function getDaysLabel(days: number | null | undefined): string {
  if (days == null) return '其他';
  if (days <= 0) return '明日必产';
  if (days === 1) return '后日必产';
  if (days <= 3) return '优先';
  return '其他';
}

/** 根据距必须开工天数映射颜色 */
export function getDaysColor(days: number | null | undefined): string {
  if (days == null) return 'default';
  if (days <= 0) return 'red';
  if (days === 1) return 'orange';
  if (days <= 3) return 'blue';
  return 'default';
}

/** 优先级标签 → Ant Design Tag 颜色映射 */
export const PRIORITY_COLORS: Record<string, string> = {
  '明日必产': 'red',
  '后日必产': 'orange',
  '优先': 'blue',
  '可选': 'green',
  '其他': 'default',
};

/** 优先级筛选器选项（含全部4个级别） */
export const PRIORITY_FILTER_OPTIONS = [
  { label: '明日必产', value: '明日必产' },
  { label: '后日必产', value: '后日必产' },
  { label: '优先', value: '优先' },
  { label: '其他', value: '其他' },
];
