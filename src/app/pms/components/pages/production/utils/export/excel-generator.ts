import type { MaterialSummary } from './types';
import { parseSheetSize, parseThickness } from './types';

const HEADERS = [
  '材料名称', '原片编号', '原片宽度(mm)', '原片高度(mm)', '原片厚度(mm)',
  '原片序号', '利用率(%)', '切品数', '切品编号', '切品宽度(mm)',
  '切品高度(mm)', 'X坐标(mm)', 'Y坐标(mm)', '切品序号',
  '原片总面积(m2)', '切品总面积(m2)', '切品总数', '总切割距离(m)',
];

function buildRows(mat: MaterialSummary): Record<string, string | number>[] {
  const thickness = parseThickness(mat.materialName);
  const rows: Record<string, string | number>[] = [];
  let slabIx = 0;

  for (const layout of mat.layouts) {
    slabIx++;
    const { width: sheetW, height: sheetH } = parseSheetSize(layout.sheetSize);
    let pieceIx = 0;

    for (const piece of layout.pieces) {
      pieceIx++;
      const row: Record<string, string | number> = {};
      HEADERS.forEach((h, i) => {
        row[h] = [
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
        ][i] ?? '';
      });
      rows.push(row);
    }
  }
  return rows;
}

/** 生成 Excel 工作簿，每种材料一个 Sheet（Generate Excel workbook, one sheet per material） */
export async function generateExcel(materials: MaterialSummary[]): Promise<ArrayBuffer> {
  const { createWorkbook, addJsonSheet, workbookToBuffer } = await import('@/utils/excel');
  const wb = createWorkbook();

  for (const mat of materials) {
    const rows = buildRows(mat);
    const sheetName = mat.materialName.slice(0, 31);
    addJsonSheet(wb, sheetName, rows, {
      header: HEADERS,
      columnWidths: HEADERS.map((h) => Math.max(h.length * 2, 12)),
    });
  }

  return workbookToBuffer(wb);
}
