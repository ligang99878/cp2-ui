import type { LabelTemplate as ApiLabelTemplate } from './api/use-label-templates';
import { designTokens } from '@pane/web-core';

// ============== 类型定义 ==============
export interface FieldItem {
  id: string;
  name: string;
  icon: string;
}

export interface DroppedField extends FieldItem {
  [key: string]: unknown;
  instanceId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  showFieldName?: boolean;
  displayText?: string;
  displayMode?: 'text' | 'qrcode';
  codeSourceField?: string;
  nameSourceField?: string;
  qrSize?: number;
  qrFgColor?: string;
  qrBgColor?: string;
}

export interface LabelTemplate {
  id: string;
  name: string;
  fields: DroppedField[];
  sizeKey: string;
  customWidth: number;
  customHeight: number;
  createdAt: number;
  updatedAt: number;
  pcHeader?: DroppedHeaderField[];
  pcMiddle?: DroppedHeaderField[];
  pcTables?: DetailTable[];
  pcPageTitle?: PageTitleConfig;
}

export interface LabelSize {
  key: string;
  label: string;
  width: number;
  height: number;
}

export type LabelCategory = 'semi_finished' | 'finished' | 'process_card';

// ============== 流程卡类型定义 ==============
export interface DroppedHeaderField extends FieldItem {
  instanceId: string;
  rowId: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  fieldWidth?: number;
  fieldHeight?: number;
  showFieldName?: boolean;
  displayText?: string;
  prefixText?: string;
  suffixText?: string;
}

export interface TableColumn {
  id: string;
  fieldId: string;
  fieldName: string;
  columnWidth: number;
  textAlign: 'left' | 'center' | 'right';
  fontSize?: number;
  bold?: boolean;
}

export interface TableStyle {
  borderColor: string;
  borderWidth: number;
  headerBgColor: string;
  headerFontSize: number;
  headerFontWeight: 'normal' | 'bold';
  bodyFontSize: number;
  rowHeight: number;
  previewRowCount: number;
  showOuterBorder: boolean;
  showRowLines: boolean;
  showColumnLines: boolean;
  titleFontSize: number;
  titleBold: boolean;
  titleItalic: boolean;
  titleUnderline: boolean;
  titleTextAlign: 'left' | 'center' | 'right';
  titleTextColor: string;
  showTitle: boolean;
}

export interface DetailTable {
  id: string;
  name: string;
  columns: TableColumn[];
  style: TableStyle;
}

export interface PageTitleConfig {
  text: string;
  displayText: string;
  showFieldName: boolean;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: 'left' | 'center' | 'right';
  textColor: string;
  visible: boolean;
}

export type PcSelectionType = 'header_field' | 'middle_field' | 'table_column' | 'table_global' | 'page_title' | 'header_zone' | null;

export interface LabelCategoryConfig {
  fields: DroppedField[];
  sizeKey: string;
  customWidth: number;
  customHeight: number;
  templates: LabelTemplate[];
  pcHeader?: DroppedHeaderField[];
  pcMiddle?: DroppedHeaderField[];
  pcTables?: DetailTable[];
  pcPageTitle?: PageTitleConfig;
  pcPaperSize?: { sizeKey: string; width: number; height: number };
}

// ============== 常量 ==============
export const SEMI_FINISHED_FIELD_IDS = [
  'piece_no', 'id_qrcode', 'process_card_no',
  'customer_name', 'order_no',
  'product_name', 'size', 'thickness_material', 'glass_config', 'laminate_pos',
  'process_route', 'process_abbr',
  'piece_count_display', 'shipping_address', 'packaging_method',
];

export const FINISHED_FIELD_IDS = [
  'product_name', 'size', 'thickness_material', 'glass_config',
  'id_qrcode', 'process_route', 'process_abbr',
  'customer_name', 'order_no', 'delivery_date',
  'package_req', 'batch', 'quantity', 'piece_count_display',
  'total_area', 'total_weight', 'special_req', 'order_description',
];

export const COL_WIDTH_PRESETS = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 70, 76, 82, 88, 94, 100, 106, 112, 118, 120];

// 流程卡预览 mock 数据
export const MOCK_DATA_MAP: Record<string, (i: number) => string> = {
  serial_no: (i) => String(i + 1),
  piece_no: (i) => `A${String(i + 1).padStart(3, '0')}`,
  size: () => `${(1000 + Math.random() * 500) | 0} x ${(600 + Math.random() * 400) | 0}`,
  piece_area: () => (0.5 + Math.random() * 1.5).toFixed(2),
  piece_perimeter: () => (2 + Math.random() * 4).toFixed(2),
  piece_weight: () => (1 + Math.random() * 5).toFixed(1),
  thickness_material: () => ['5mm白玻', '6mm超白', '8mm白玻', '5mm Low-E'][Math.floor(Math.random() * 4)]!,
  quantity: () => String(Math.ceil(Math.random() * 10)),
  process_abbr: () => ['切磨钢', '切磨洗钢中', '切磨钢夹'][Math.floor(Math.random() * 3)]!,
  mark_info: () => ['A面', 'B面', '无'][Math.floor(Math.random() * 3)]!,
  special_req: () => ['', '需弯钢', '需磨圆角'][Math.floor(Math.random() * 3)]!,
  customer_name: (i) => `customer_name_${i + 1}`,
  order_no: (i) => `ORD${String(i + 1).padStart(4, '0')}`,
  product_name: () => ['钢化玻璃', '中空玻璃', '夹胶玻璃'][Math.floor(Math.random() * 3)]!,
  product_size: () => `${(1000 + Math.random() * 500) | 0}x${(600 + Math.random() * 400) | 0}`,
  material_name: (i) => `material_name_${i + 1}`,
  glass_config: (i) => `glass_config_${i + 1}`,
};

export const PROCESS_CARD_FIELD_IDS = [
  'customer_name', 'order_no', 'delivery_date',
  'product_name', 'product_size', 'quantity',
  'glass_config', 'special_req', 'package_req',
  'total_quantity', 'total_area', 'total_perimeter', 'total_weight',
  'id_qrcode', 'task_no', 'serial_no',
  'piece_no', 'layer_code', 'size',
  'piece_area', 'piece_perimeter', 'piece_weight',
  'material_name', 'process_route',
  'ps_step_name', 'ps_step_abbr', 'ps_piece_count',
  'ps_total_area', 'ps_total_perimeter', 'ps_total_weight', 'ps_remark',
];

export const CATEGORY_FIELD_MAP: Record<LabelCategory, string[]> = {
  semi_finished: SEMI_FINISHED_FIELD_IDS,
  finished: FINISHED_FIELD_IDS,
  process_card: PROCESS_CARD_FIELD_IDS,
};

export const CATEGORY_DEFINITIONS: { key: LabelCategory; label: string }[] = [
  { key: 'semi_finished', label: '半成品标签' },
  { key: 'finished', label: '成品标签' },
  { key: 'process_card', label: '流程卡配置' },
];

// ============== 流程卡常量 ==============
export const DEFAULT_TABLE_STYLE: TableStyle = {
  borderColor: '#1d2129',
  borderWidth: 1,
  headerBgColor: '#f7f8fa',
  headerFontSize: 14,
  headerFontWeight: 'bold',
  bodyFontSize: 14,
  rowHeight: 32,
  previewRowCount: 5,
  showOuterBorder: true,
  showRowLines: true,
  showColumnLines: true,
  titleFontSize: 14,
  titleBold: false,
  titleItalic: false,
  titleUnderline: false,
  titleTextAlign: 'center',
  titleTextColor: '#1d2129',
  showTitle: true,
};

export const PC_FIELD_GROUPS = [
  { title: '客户/订单', groupKey: 'header', fieldIds: ['customer_name', 'order_no', 'delivery_date'] },
  { title: '产品配置', groupKey: 'header', fieldIds: ['product_name', 'product_size', 'quantity', 'glass_config'] },
  { title: '业务/物流', groupKey: 'header', fieldIds: ['special_req', 'package_req'] },
  { title: '统计', groupKey: 'header', fieldIds: ['total_quantity', 'total_area', 'total_perimeter', 'total_weight'] },
  { title: '追踪', groupKey: 'header', fieldIds: ['id_qrcode', 'task_no'] },
  { title: '明细表列', groupKey: 'table_column', fieldIds: ['serial_no', 'piece_no', 'layer_code', 'size', 'piece_area', 'piece_perimeter', 'piece_weight', 'material_name', 'glass_config', 'process_route', 'customer_name', 'quantity', 'special_req'] },
  { title: '工序统计列', groupKey: 'process_stat_column', fieldIds: ['ps_step_name', 'ps_step_abbr', 'ps_piece_count', 'ps_total_area', 'ps_total_perimeter', 'ps_total_weight', 'ps_remark'] },
];

export const PC_PAPER_PRESETS = [
  { key: 'a4_landscape', label: 'A4 横版', width: 297, height: 210 },
  { key: 'a4_portrait', label: 'A4 竖版', width: 210, height: 297 },
];

export const PC_MM_TO_PX = 3.78;
export const PC_ZOOM_PRESETS = [200, 150, 100, 75, 50];

export const PC_MOCK_DATA: Record<string, (i: number) => string> = {
  serial_no: (i) => String(i + 1),
  piece_no: (i) => `A${String(i + 1).padStart(3, '0')}`,
  size: () => `${(1000 + Math.random() * 500) | 0} x ${(600 + Math.random() * 400) | 0}`,
  piece_area: () => (0.5 + Math.random() * 1.5).toFixed(2),
  piece_perimeter: () => (2 + Math.random() * 4).toFixed(2),
  piece_weight: () => (1 + Math.random() * 5).toFixed(1),
  thickness_material: () => ['5mm白玻', '6mm超白', '8mm白玻', '5mm Low-E'][Math.floor(Math.random() * 4)]!,
  quantity: () => String(Math.ceil(Math.random() * 10)),
  process_abbr: () => ['切磨钢', '切磨洗钢中', '切磨钢夹'][Math.floor(Math.random() * 3)]!,
  special_req: () => ['', '需弯钢', '需磨圆角'][Math.floor(Math.random() * 3)]!,
  ps_step_name: (i) => ['切割', '磨边', '钢化', '中空', '夹胶'][i % 5]!,
  ps_step_abbr: (i) => ['切', '磨', '钢', '中', '夹'][i % 5]!,
  ps_piece_count: () => String(Math.ceil(Math.random() * 20)),
  ps_total_area: () => (2 + Math.random() * 10).toFixed(2),
  ps_total_perimeter: () => (5 + Math.random() * 20).toFixed(2),
  ps_total_weight: () => (10 + Math.random() * 50).toFixed(2),
  ps_remark: () => '',
};

export function getPcMockValue(fieldId: string, rowIndex: number) {
  return PC_MOCK_DATA[fieldId]?.(rowIndex) ?? `${fieldId}_${rowIndex + 1}`;
}

export const DEFAULT_PC_PAGE_TITLE: PageTitleConfig = {
  text: '流程卡页头', displayText: '流程卡页头', showFieldName: false,
  fontSize: designTokens.fontSizeHeading03, bold: true, italic: false, underline: false,
  textAlign: 'center', textColor: '#1d2129', visible: true,
};

export const TEXT_FIELDS: FieldItem[] = [
  { id: 'piece_no', name: '编号', icon: 'hash' },
  { id: 'id_qrcode', name: 'ID/二维码', icon: 'qrcode' },
  { id: 'process_card_no', name: '流程卡编号', icon: 'hash' },
  { id: 'task_no', name: '任务编号', icon: 'hash' },
  { id: 'customer_name', name: '客户名称', icon: 'user' },
  { id: 'order_no', name: '订单号', icon: 'hash' },
  { id: 'product_name', name: '成品名称', icon: 'tag' },
  { id: 'product_size', name: '产品尺寸', icon: 'ruler' },
  { id: 'size', name: '尺寸', icon: 'ruler' },
  { id: 'thickness_material', name: '厚度/材质', icon: 'ruler' },
  { id: 'glass_config', name: '成品配置', icon: 'layers' },
  { id: 'laminate_pos', name: '合片位置', icon: 'compass' },
  { id: 'material_name', name: '材质名称', icon: 'tag' },
  { id: 'layer_code', name: '层编码', icon: 'layers' },
  { id: 'process_route', name: '工艺路线', icon: 'route' },
  { id: 'process_abbr', name: '工艺简称', icon: 'route' },
  { id: 'quantity', name: '数量', icon: 'number' },
  { id: 'piece_count_display', name: '当前数/总数', icon: 'number' },
  { id: 'total_quantity', name: '总数量', icon: 'number' },
  { id: 'piece_area', name: '单片面积', icon: 'area' },
  { id: 'piece_perimeter', name: '单片周长', icon: 'ruler' },
  { id: 'piece_weight', name: '单片重量', icon: 'weight' },
  { id: 'total_area', name: '总面积', icon: 'area' },
  { id: 'total_perimeter', name: '总周长', icon: 'ruler' },
  { id: 'total_weight', name: '总重量', icon: 'weight' },
  { id: 'package_req', name: '包装要求', icon: 'box' },
  { id: 'packaging_method', name: '包装方式', icon: 'box' },
  { id: 'shipping_address', name: '送货地址', icon: 'compass' },
  { id: 'batch', name: '批次', icon: 'tag' },
  { id: 'special_req', name: '特殊要求', icon: 'clipboard' },
  { id: 'order_description', name: '订单说明', icon: 'notes' },
  { id: 'delivery_date', name: '交货日期', icon: 'date' },
  { id: 'serial_no', name: '序号', icon: 'number' },
  { id: 'ps_step_name', name: '工序名称', icon: 'route' },
  { id: 'ps_step_abbr', name: '工序简称', icon: 'route' },
  { id: 'ps_piece_count', name: '工序片数', icon: 'number' },
  { id: 'ps_total_area', name: '工序面积', icon: 'area' },
  { id: 'ps_total_perimeter', name: '工序周长', icon: 'ruler' },
  { id: 'ps_total_weight', name: '工序重量', icon: 'weight' },
  { id: 'ps_remark', name: '工序备注', icon: 'notes' },
];

export const LABEL_FIELD_SOURCE_OPTIONS = TEXT_FIELDS.map(f => ({ value: f.id, label: f.name }));

export const PRESET_SIZES: LabelSize[] = [
  { key: 'small', label: '小尺寸', width: 80, height: 25 },
  { key: 'standard', label: '标准尺寸', width: 100, height: 70 },
];

export const FONT_SIZE_PRESETS = [8, 9, 10, 11, 12, 14, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72];
export const MM_TO_PX = 11.34;
export const BASE_ZOOM_SCALE = 0.75;
export const ZOOM_PRESETS = [400, 200, 150, 100];
export const DEFAULT_FIELD_W = 120;
export const DEFAULT_FIELD_H = 32;
export const DEFAULT_QR_SIZE = 140;
export const MIN_FIELD_W = 30;
export const MIN_FIELD_H = 20;

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const RESIZE_HANDLES: { handle: ResizeHandle; cursor: string }[] = [
  { handle: 'nw', cursor: 'nw-resize' },
  { handle: 'n', cursor: 'n-resize' },
  { handle: 'ne', cursor: 'ne-resize' },
  { handle: 'e', cursor: 'e-resize' },
  { handle: 'se', cursor: 'se-resize' },
  { handle: 's', cursor: 's-resize' },
  { handle: 'sw', cursor: 'sw-resize' },
  { handle: 'w', cursor: 'w-resize' },
];

// ============== 工具函数 ==============
export function getHandlePos(handle: ResizeHandle, w: number, h: number): { left: number; top: number } {
  switch (handle) {
    case 'nw': return { left: -4, top: -4 };
    case 'n':  return { left: w / 2 - 4, top: -4 };
    case 'ne': return { left: w - 4, top: -4 };
    case 'e':  return { left: w - 4, top: h / 2 - 4 };
    case 'se': return { left: w - 4, top: h - 4 };
    case 's':  return { left: w / 2 - 4, top: h - 4 };
    case 'sw': return { left: -4, top: h - 4 };
    case 'w':  return { left: -4, top: h / 2 - 4 };
  }
}

export function computeResize(
  startX: number, startY: number, startW: number, startH: number,
  deltaX: number, deltaY: number,
  handle: ResizeHandle, isQR: boolean,
  canvasW: number, canvasH: number,
): { x: number; y: number; w: number; h: number } {
  let x = startX, y = startY, w = startW, h = startH;
  switch (handle) {
    case 'nw': x += deltaX; y += deltaY; w -= deltaX; h -= deltaY; break;
    case 'n': y += deltaY; h -= deltaY; break;
    case 'ne': y += deltaY; w += deltaX; h -= deltaY; break;
    case 'e': w += deltaX; break;
    case 'se': w += deltaX; h += deltaY; break;
    case 's': h += deltaY; break;
    case 'sw': x += deltaX; w -= deltaX; h += deltaY; break;
    case 'w': x += deltaX; w -= deltaX; break;
  }
  if (isQR) {
    const size = Math.max(w, h);
    const fixedRight = startX + startW;
    const fixedBottom = startY + startH;
    switch (handle) {
      case 'nw': x = fixedRight - size; y = fixedBottom - size; break;
      case 'ne': y = fixedBottom - size; break;
      case 'sw': x = fixedRight - size; break;
      case 'w': x = fixedRight - size; break;
      case 'n': y = fixedBottom - size; break;
      default: break;
    }
    w = size; h = size;
  }
  const minW = isQR ? 40 : MIN_FIELD_W;
  const minH = isQR ? 40 : MIN_FIELD_H;
  if (w < minW) { if (handle === 'nw' || handle === 'sw' || handle === 'w') x = startX + startW - minW; w = minW; if (isQR) h = minW; }
  if (h < minH) { if (handle === 'nw' || handle === 'ne' || handle === 'n') y = startY + startH - minH; h = minH; if (isQR) w = minH; }
  x = Math.max(0, x); y = Math.max(0, y);
  if (x + w > canvasW) w = canvasW - x;
  if (y + h > canvasH) h = canvasH - y;
  w = Math.max(w, minW); h = Math.max(h, minH);
  x = Math.min(x, canvasW - w); y = Math.min(y, canvasH - h);
  return { x, y, w, h };
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function saveLabelConfig(category: LabelCategory, config: LabelCategoryConfig): void {
  try {
    localStorage.setItem(`label_config_${category}`, JSON.stringify(config));
  } catch { /* ignore */ }
}

export function migrateField(field: Record<string, unknown>, index: number): DroppedField {
  if (typeof field.x === 'number' && typeof field.y === 'number') return field as DroppedField;
  return {
    ...field,
    x: 6,
    y: 6 + index * 34,
    w: Number(field.fieldWidth) || (field.id === 'id_qrcode' ? DEFAULT_QR_SIZE : DEFAULT_FIELD_W),
    h: Number(field.fieldHeight) || (field.id === 'id_qrcode' ? DEFAULT_QR_SIZE : DEFAULT_FIELD_H),
  } as DroppedField;
}

export function loadLabelConfig(category: LabelCategory): LabelCategoryConfig | null {
  try {
    const raw = localStorage.getItem(`label_config_${category}`);
    if (!raw) return null;
    const config = JSON.parse(raw);
    if (!Array.isArray(config.fields)) config.fields = [];
    config.fields = config.fields.map((f: Record<string, unknown>, i: number) => migrateField(f, i));
    if (!Array.isArray(config.templates)) config.templates = [];
    config.templates = config.templates.map((tpl: Record<string, unknown>) => ({
      ...tpl,
      fields: Array.isArray(tpl.fields) ? (tpl.fields as Record<string, unknown>[]).map((f: Record<string, unknown>, i: number) => migrateField(f, i)) : [],
    }));
    if (!config.sizeKey) config.sizeKey = 'small';
    if (!config.customWidth) config.customWidth = 80;
    if (!config.customHeight) config.customHeight = 25;
    return config as LabelCategoryConfig;
  } catch { return null; }
}

export function apiToLocalTemplate(api: ApiLabelTemplate): LabelTemplate {
  const c = (api.templateContent ?? {}) as Record<string, unknown>;
  return {
    id: api.id,
    name: api.name,
    fields: Array.isArray(c.fields) ? (c.fields as Record<string, unknown>[]).map((f: Record<string, unknown>, i: number) => migrateField(f, i)) : [],
    sizeKey: api.paperSizeKey,
    customWidth: Number(api.paperWidthMm),
    customHeight: Number(api.paperHeightMm),
    createdAt: new Date(api.createdAt).getTime(),
    updatedAt: new Date(api.updatedAt).getTime(),
    pcHeader: c.pcHeader as DroppedHeaderField[] | undefined,
    pcMiddle: c.pcMiddle as DroppedHeaderField[] | undefined,
    pcTables: c.pcTables as DetailTable[] | undefined,
    pcPageTitle: c.pcPageTitle as PageTitleConfig | undefined,
  };
}
