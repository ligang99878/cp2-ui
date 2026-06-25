import type { MaterialSummary } from './types';
import { parseSheetSize, parseThickness } from './types';

const HEADERS = [
  '材料名称', '原片编号', '原片宽度(mm)', '原片高度(mm)', '原片厚度(mm)',
  '原片序号', '利用率(%)', '切品数', '切品编号', '切品宽度(mm)',
  '切品高度(mm)', 'X坐标(mm)', 'Y坐标(mm)', '切品序号',
  '原片总面积(m2)', '切品总面积(m2)', '切品总数', '总切割距离(m)',
];

function escCsv(v: string | number): string {
  const s = String(v);
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

/** 将 materials 数组生成 CSV 字符串（每行一个切品） */
export function generateCsv(materials: MaterialSummary[]): string {
  const rows: string[] = [HEADERS.map(escCsv).join(',')];

  for (const mat of materials) {
    const thickness = parseThickness(mat.materialName);
    let slabIx = 0;

    for (const layout of mat.layouts) {
      slabIx++;
      const { width: sheetW, height: sheetH } = parseSheetSize(layout.sheetSize);
      let pieceIx = 0;

      for (const piece of layout.pieces) {
        pieceIx++;
        rows.push(
          [
            mat.materialName,
            layout.sheetNo,
            sheetW,
            sheetH,
            thickness,
            slabIx,
            layout.utilizationRate,
            layout.cutCount,
            piece.label,
            piece.width,
            piece.height,
            piece.x,
            piece.y,
            pieceIx,
            mat.totalSheetArea,
            mat.totalCutArea,
            mat.totalCutCount,
            mat.totalCutDistance,
          ]
            .map(escCsv)
            .join(','),
        );
      }
    }
  }

  return rows.join('\n');
}
