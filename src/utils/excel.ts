/**
 * Excel 工具函数 — 基于 exceljs 封装
 * 提供与原 xlsx 库等效的常用操作接口
 */
import * as ExcelJS from 'exceljs/dist/exceljs.min.js';

/** 通用记录类型（Record type） */
// Excel row type
type ExcelRow = Record<string, unknown>;

/**
 * 将 JSON 数组转为 ExcelJS Worksheet（工作表）
 * @param workbook - ExcelJS Workbook（工作簿）实例
 * @param sheetName - Sheet 名称（表名）
 * @param data - 行数据数组
 * @param options - 可选配置
 * @param options.header - 指定列顺序的表头数组
 * @param options.columnWidths - 列宽数组（字符数）
 */
export function addJsonSheet(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  data: ExcelRow[],
  options?: {
    header?: string[];
    columnWidths?: number[];
  },
): ExcelJS.Worksheet {
  const worksheet = workbook.addWorksheet(sheetName);

  if (data.length === 0) return worksheet;

  // 确定列顺序（Column order）
  const firstRow = data[0];
  const headers = options?.header ?? (firstRow ? Object.keys(firstRow) : []);

  // 设置列定义（Column definitions）
  worksheet.columns = headers.map((key, index) => ({
    header: key,
    key,
    width: options?.columnWidths?.[index] ?? Math.max(key.length * 2, 12),
  }));

  // 添加数据行（Data rows）
  for (const row of data) {
    const rowValues: unknown[] = headers.map((h) => row[h] ?? '');
    worksheet.addRow(rowValues);
  }

  return worksheet;
}

/**
 * 将工作簿写为 ArrayBuffer（数组缓冲区）
 * 适用于前端 Blob 下载场景
 */
export async function workbookToBuffer(workbook: ExcelJS.Workbook): Promise<ArrayBuffer> {
  const buffer = await workbook.xlsx.writeBuffer();
  // ExcelJS.Buffer 在浏览器中实际为 ArrayBuffer
  if (buffer instanceof ArrayBuffer) return buffer;
  // 兜底：将 Buffer/Uint8Array 转为 ArrayBuffer
  const uint8 = new Uint8Array(buffer);
  return uint8.buffer;
}

/**
 * 将工作簿保存为文件并触发浏览器下载
 * @param workbook - ExcelJS Workbook（工作簿）实例
 * @param filename - 文件名（含 .xlsx 扩展名）
 */
export async function downloadWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string,
): Promise<void> {
  const buffer = await workbookToBuffer(workbook);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 创建新的 ExcelJS Workbook（工作簿）实例
 */
export function createWorkbook(): ExcelJS.Workbook {
  return new ExcelJS.Workbook();
}
