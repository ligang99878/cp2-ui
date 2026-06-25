// ── 导出相关共享类型 ──

export type ExportFormat = 'csv' | 'excel' | 'xml' | 'opt';

export interface LayoutPiece {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export interface LayoutSheet {
  id: string;
  sheetNo: string;
  sheetSize: string;
  utilizationRate: number;
  cutCount: number;
  pieces: LayoutPiece[];
}

export interface MaterialSummary {
  materialName: string;
  createTime: string;
  sheetSize: string;
  totalSheetArea: number;
  totalSheetCount: number;
  totalUtilization: number;
  totalCutArea: number;
  totalCutCount: number;
  totalCutDistance: number;
  layouts: LayoutSheet[];
}

export interface OptimizationResultData {
  solutions: unknown[];
  materials: MaterialSummary[];
  tipMessage: string;
}

// ── 工具函数 ──

/** 解析 "3660×2600" 格式的原片尺寸 */
export function parseSheetSize(str: string): { width: number; height: number } {
  const parts = str.split(/[×x\u00D7]/);
  return {
    width: parseInt(parts[0]!) || 0,
    height: parseInt(parts[1]!) || 0,
  };
}

/** 从材料名称解析厚度，如 "8mm超白玻璃" → 8 */
export function parseThickness(materialName: string): number {
  const m = materialName.match(/(\d+(?:\.\d+)?)\s*mm/i);
  return m ? parseFloat(m[1]!) : 0;
}

/** 从材料名称推导任务类别，如 "5mm白玻" → "5白" */
export function deriveTaskCate(materialName: string, thickness: number): string {
  if (!materialName) return '';
  const thkInt = thickness === Math.floor(thickness) ? Math.floor(thickness) : 0;
  let short = materialName.replace(/\d+(\.\d+)?\s*mm/i, '').trim();
  short = short.replace(/^普通?/, '').replace(/玻$/, '');
  if (thkInt && short) return `${thkInt}${short}`;
  if (thkInt) return String(thkInt);
  return short || '';
}
