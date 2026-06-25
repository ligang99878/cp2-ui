/**
 * 断点分段工具函数 — 与后端 rack-grouping.utils.ts 的 resolveRangeBucket 保持一致
 *
 * 用于优化参数的范围匹配：将数值映射到断点桶标签，以及从断点列表生成全部桶标签。
 */

/**
 * 根据断点列表将数值映射到范围桶标签。
 * breakpoints = [5, 8, 12] → 桶: "<5", "5~8", "8~12", ">=12"
 *
 * 规则：左闭右开 [breakpoints[i], breakpoints[i+1])
 */
export function resolveRangeBucket(rawValue: string, breakpoints: number[]): string {
  const num = parseFloat(rawValue);
  if (isNaN(num)) return rawValue || '_empty_';
  for (let i = 0; i < breakpoints.length; i++) {
    if (num < (breakpoints[i] ?? Infinity)) {
      return i === 0 ? `<${breakpoints[0]}` : `${breakpoints[i - 1]}~${breakpoints[i]}`;
    }
  }
  return `>=${breakpoints[breakpoints.length - 1]}`;
}

/**
 * 从断点列表生成全部桶标签数组。
 * breakpoints = [5, 8, 12] → ["<5", "5~8", "8~12", ">=12"]
 */
export function breakpointsToLabels(breakpoints: number[]): string[] {
  const sorted = breakpoints
    .filter((v): v is number => v != null && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  const labels: string[] = [];
  labels.push(`<${sorted[0]}`);
  for (let i = 0; i < sorted.length - 1; i++) {
    labels.push(`${sorted[i]}~${sorted[i + 1]}`);
  }
  labels.push(`>=${sorted[sorted.length - 1]}`);
  return labels;
}
