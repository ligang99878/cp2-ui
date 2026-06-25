import type { GroupPieceItem } from './GroupingDisplayList';
import { PRIORITY_COLORS } from './utils/priority';

// ===================== 类型定义 =====================

export interface OrderItem {
  id: string;
  order_no: string;
  customer_name: string;
  customer_address: string;
  delivery_date: string;
  priority: string;
  item_status: string;
  product_count: number;
  piece_count: number;
  total_area: number;
  process_route: string;
  order_type: string;
  category_name: string;
}

export interface ProductItem {
  id: string;
  order_no: string;
  order_product_id: string;
  customer_name: string;
  product_name: string;
  process_route: string;
  piece_count: number;
  total_area: number;
  delivery_date: string;
  priority: string;
  item_status: string;
  size_mm: string;
  // 新增字段（合并 Tab 后的成品展示）
  pending_piece_count: number;
  pending_area: number;
  total_piece_count: number;
  total_area_m2: number;
  width_mm: number;
  height_mm: number;
  _materialList?: MaterialListItem[];
}

/** 材料列表项（用于"成品名/玻璃结构"高亮渲染） */
export interface MaterialListItem {
  name: string;
  type_name?: string;
}

export interface ProductPiece {
  id: string;
  _layerRowId: string;
  display_id: string;
  order_no: string;
  customer_name: string;
  product_name: string;
  process_route: string;
  dimensions: string;
  finished_area_m2: number;
  quantity_units: number;
  delivery_date: string;
  priority: string;
  item_status: string;
  raw_material_name: string;
  layer_code: string;
  order_product_id?: string;
  // 层级拆分增强字段
  customer_address?: string;
  _layerIndex?: number;
  _isFirstLayer?: boolean;
  _layerCount?: number;
  _layerOriginalIndex?: number;
  _layerMaterial?: string;
  _layerCode?: string;
  _materialList?: MaterialListItem[];
  _sourcePieceId?: string;
  _pieceGroupIndex?: number;
}

export interface GroupItem {
  id: string;
  name: string;
  data: ProductPiece[];
  groupType: string;
  createTime: string;
}

export interface LayerItem {
  id: string;
  layer_code: string;
  material_name: string;
  product_name: string;
  width: number;
  height: number;
  process_route: string;
  customer_name: string;
  delivery_date: string;
  order_no: string;
  customer_address: string;
  piece_code: string;
  priority: string;
  item_status: string;
  // 层级拆分增强字段
  _materialList?: MaterialListItem[];
  _layerOriginalIndex?: number;
}

/** 从 productionParams 中提取指定 code 的数值 */
export function extractParamNum(params: unknown, codes: string[]): number {
  if (!params) return 0;
  if (Array.isArray(params)) {
    for (const code of codes) {
      const entry = params.find(
        (p: Record<string, unknown>) => p?.code === code && p?.value !== undefined && p?.value !== null && p?.value !== '',
      );
      if (entry) {
        const num = Number(entry.value);
        if (!isNaN(num) && num > 0) return num;
      }
    }
    return 0;
  }
  if (typeof params === 'object') {
    const obj = params as Record<string, unknown>;
    for (const code of codes) {
      const val = obj[code];
      if (val !== undefined && val !== null && val !== '') {
        const num = Number(val);
        if (!isNaN(num) && num > 0) return num;
      }
    }
  }
  return 0;
}

export const WIDTH_CODES = ['width', 'widthMm', 'w', 'WIDTH'];
export const HEIGHT_CODES = ['height', 'heightMm', 'h', 'HEIGHT'];

/** 从 productionParams 中提取宽×高 dimensions 字符串 */
export function formatDimensions(params: unknown): string {
  const w = extractParamNum(params, WIDTH_CODES);
  const h = extractParamNum(params, HEIGHT_CODES);
  if (w > 0 && h > 0) return `${w}×${h}`;
  if (w > 0) return `${w}×-`;
  if (h > 0) return `-×${h}`;
  return '-';
}

// ===================== 优化结果类型 =====================

export interface OptimizationSolution {
  id: string;
  name: string;
  type: 'balance' | 'full' | 'maxCapacity';
  optimizationRate: number;
  inputArea: number;
  optionalArea: number;
  inputSheets: number;
  inputCost: string;
}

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
  solutions: OptimizationSolution[];
  materials: MaterialSummary[];
  tipMessage: string;
}

// ===================== 常量 =====================

export const statusMap: Record<string, { label: string; color: string }> = {
  pending: { label: '待排产', color: 'default' },
  in_progress: { label: '生产中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  waiting: { label: '等待中', color: 'warning' },
  scheduled: { label: '已排产', color: 'success' },
  partial_scheduled: { label: '部分排产', color: 'warning' },
  ready: { label: '准备生产', color: 'green' },
};

export const priorityColors = PRIORITY_COLORS;

export type ActionType =
  | 'aiGroupOptional'
  | 'aiGroupRequired'
  | 'groupRequired'
  | 'groupOptional'
  | null;

export type TabKey = 'productItem' | 'grouping' | 'selected';

// ProductPiece → GroupPieceItem 字段映射
export function mapPieceToGroupPieceItem(p: ProductPiece): GroupPieceItem {
  return {
    pieceId: p.id,
    pieceNo: p.display_id || p.id,
    displayId: p.display_id,
    productName: p.product_name,
    customerName: p.customer_name,
    orderId: p.order_no,
    orderProductId: p.order_product_id as string | undefined,
    processRoute: p.process_route,
    dimensions: p.dimensions,
    area: p.finished_area_m2,
    quantity: p.quantity_units,
    glassPieceCount: p.quantity_units,
    schedulableQuantity: p.quantity_units,
    deliveryDate: p.delivery_date,
    priority: p.priority,
    itemStatus: p.item_status,
    status: p.item_status,
    rawMaterial: p.raw_material_name,
    glassConfig: p.raw_material_name,
    layerCode: p.layer_code,
    _layerRowId: p._layerRowId || p.id,
    _layerIndex: p._layerIndex,
    _layerMaterial: p._layerMaterial,
    _layerCode: p._layerCode,
    _layerOriginalIndex: p._layerOriginalIndex,
    _sourcePieceId: p._sourcePieceId,
    rawMaterialList: p._materialList as unknown[],
  };
}

export interface SheetSpecItem {
  key: string;
  title: string;
  name: string;
  width: number;
  height: number;
}

export interface SheetSpecGroup {
  key: string;
  title: string;
  thickness: number;
  children: SheetSpecItem[];
}

/** 每条已选原片的参数值 */
export interface SheetParamValues {
  edgeTrimFourSides: boolean;
  edgeTrim: number[];       // [left, top, right, bottom]
  snapMargin: number;
}
