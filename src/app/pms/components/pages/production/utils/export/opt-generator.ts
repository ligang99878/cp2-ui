/**
 * OPT 切割机格式导出
 * 从旧系统 optimization.py _sheets_to_opt 移植
 */
import { dimToHex, buildOptTree } from './guillotine';
import type { MaterialSummary, LayoutPiece } from './types';
import { parseSheetSize, parseThickness } from './types';

/** 生成 OPT 切割机格式内容 */
export function generateOpt(material: MaterialSummary): string {
  const thickness = parseThickness(material.materialName);
  const lines: string[] = [];
  let pieceCounter = 1;
  const allMappings = new Map<number, string>();

  for (let patIdx = 0; patIdx < material.layouts.length; patIdx++) {
    const layout = material.layouts[patIdx];
    const { width: sheetW, height: sheetH } = parseSheetSize(layout!.sheetSize);
    if (!sheetW || !sheetH) continue;

    const patHex = (patIdx + 1).toString(16).toUpperCase();
    const wHex = dimToHex(sheetW);
    const hHex = dimToHex(sheetH);
    const tHex = dimToHex(thickness);

    // Y 翻转: 前端 y=0 在顶部 → OPT y=0 在底部
    const flippedPieces: LayoutPiece[] = layout!.pieces.map((p) => ({
      ...p,
      y: sheetH - p.y - p.height,
    }));

    const result = buildOptTree(flippedPieces, 0, 0, sheetW, sheetH, pieceCounter);
    pieceCounter = result.nextCounter;
    result.mapping.forEach((v, k) => allMappings.set(k, v));

    lines.push(`[P${patHex}H${patHex}R${wHex}R${hHex}t${tHex}x0y0${result.tree}]`);
    lines.push('');
  }

  // 映射段
  const sortedIds = [...allMappings.keys()].sort((a, b) => a - b);
  for (const localId of sortedIds) {
    const origId = allMappings.get(localId)!;
    lines.push(`N${localId.toString(16).toUpperCase()} B${origId}`);
    lines.push('');
  }

  return lines.join('\n');
}
