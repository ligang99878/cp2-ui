/* ---- 智能下单 类型定义 & 示例数据 ---- */

export interface OrderProcess {
  id: string;
  name: string;
  unitPrice: number;
  layerName?: string;
  incomplete?: boolean;
  special_procedure?: 'hole' | 'notch' | 'labeling' | null;
}

export interface ProcessItem {
  id: string;
  name: string;
  unitPrice: number;
  special_procedure?: 'hole' | 'notch' | 'labeling' | null;
  material_type_id?: string | null;
  multi_layer_unified?: boolean;
}

export interface ProcessGroup {
  groupName: string;
  groupKey: string;
  items: ProcessItem[];
}

export interface OrderSpec {
  id: string;
  shape: string;
  width: number;
  height: number;
  quantity: number;
  area: number;
  unitPrice: number;
  totalPrice: number;
  processes: OrderProcess[];
  selected: boolean;
  excelRow?: Record<string, string>;
  holes?: CanvasShape[] | null;
  notches?: CanvasShape[] | null;
}

export interface OrderProduct {
  id: string;
  categoryName: string;
  productName: string;
  specifications: OrderSpec[];
  selected: boolean;
  /** 表单快照，用于编辑模式恢复（手动录单添加时自动保存） */
  formSnapshot?: ProductFormSnapshot;
}

/* ---- 表单快照类型（用于编辑模式恢复） ---- */

export interface LayerSizeSnapshot {
  width: string;
  height: string;
  x: string;
  y: string;
  arcLength: string;
  radius: string;
  archHeight: string;
  chordLength: string;
  canvasShapes?: CanvasShape[] | null;
  shapeData?: string | null;
}

export interface SizeCardSnapshot {
  id: string;
  shape: string;
  outline: string;
  bendDirection: string;
  width: string;
  height: string;
  quantity: string;
  fanType: string;
  position: string;
  series: string;
  shapeData: string | null;
  canvasShapes?: CanvasShape[] | null;
  holes?: CanvasShape[] | null;
  notches?: CanvasShape[] | null;
  layers: LayerSizeSnapshot[];
}

export interface ProductFormSnapshot {
  categoryId: string;
  materialValues: Record<string, string | undefined>;
  sizeCards: SizeCardSnapshot[];
}

/**
 * 合并规格组 — 与原系统 mergedSpecs 对应
 * 将尺寸/形状相同的物理单元聚合，用于批量孔位/缺口编辑
 */
export interface MergedSpecGroup {
  id: string;
  width: number;
  height: number;
  shape: string;
  quantity: number;
  dimensions: Record<string, number>;
  holes: CanvasShape[];
  notches: CanvasShape[];
  sheetShapes: CanvasShape[];
  /** 该组合并的原始尺寸卡索引列表 */
  mergedCardIndices: number[];
}

/**
 * handleConfirm 最终输出的形状数据结构
 */
export interface ShapeConfirmData {
  shapeKey: string;
  shapeName: string;
  dimensions: Record<string, number>;
  area: number;
  description: string;
  shapes: CanvasShape[];
  holes: CanvasShape[];
  notches: CanvasShape[];
}

export interface ManualSpec {
  id: string;
  shape: string;
  width: number | null;
  height: number | null;
  quantity: number | null;
}

export type FlowPhase = 'upload' | 'processing' | 'result' | 'success';
export type TabKey = 'ai' | 'manual';
export type AiPhase = 'uploading' | 'parsing' | 'thinking' | 'content';

/* ---- 上传文件类型识别 ---- */
export type UploadedFileType = 'image' | 'excel' | 'pdf' | 'word' | 'unknown';

export interface UploadedFileInfo {
  file: File;
  fileType: UploadedFileType;
  objectUrl: string;
  fileName: string;
}

export function detectFileType(file: File): UploadedFileType {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'tiff', 'tif'].includes(ext)) return 'image';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx'].includes(ext)) return 'word';
  if (file.type.startsWith('image/')) return 'image';
  return 'unknown';
}

/* ---- 多文件识别结果 ---- */
export interface AIFileResult {
  key: string;
  title: string;
  fileInfo: UploadedFileInfo;
  orders: OrderProduct[];
  previewHtml: string | null;
  excelHeaders?: string[];
  excelRowData?: Record<string, Record<string, string>>;
}

export const MOCK_ORDERS: OrderProduct[] = [
  {
    id: '1', categoryName: '平板玻璃', productName: '5mm 超白浮法玻璃',
    specifications: [
      { id: 's1', shape: '矩形', width: 1000, height: 2000, quantity: 10, area: 2.0, unitPrice: 85, totalPrice: 1700, processes: [{ id: 't06', name: '全钢化', unitPrice: 15 }, { id: 't08', name: '单面磨砂', unitPrice: 18, layerName: 'A面' }, { id: 't14', name: '粗磨', unitPrice: 8 }], selected: true },
      { id: 's2', shape: '矩形', width: 800, height: 1500, quantity: 5, area: 1.2, unitPrice: 85, totalPrice: 510, processes: [{ id: 't06', name: '全钢化', unitPrice: 15 }, { id: 't12', name: '开孔', unitPrice: 20, special_procedure: 'hole' }], selected: true },
      { id: 's3', shape: '矩形', width: 600, height: 900, quantity: 20, area: 0.54, unitPrice: 85, totalPrice: 918, processes: [], selected: true },
    ], selected: true,
  },
  {
    id: '2', categoryName: '中空玻璃', productName: '5+12A+5 中空玻璃',
    specifications: [
      { id: 's4', shape: '矩形', width: 1200, height: 2400, quantity: 8, area: 2.88, unitPrice: 120, totalPrice: 2764.8, processes: [{ id: 't15', name: '精磨', unitPrice: 12 }, { id: 't11', name: '开缺', unitPrice: 25, special_procedure: 'notch' }], selected: true },
      { id: 's5', shape: '异形', width: 500, height: 500, quantity: 3, area: 0.25, unitPrice: 120, totalPrice: 90, processes: [], selected: true },
    ], selected: true,
  },
];

export const MOCK_CUSTOMERS = [
  { value: 'c1', label: '张三玻璃店' },
  { value: 'c2', label: '李四门窗厂' },
  { value: 'c3', label: '王五装饰工程' },
];

export const MOCK_BRANDS = [
  { value: 'b1', label: '品牌A' },
  { value: 'b2', label: '品牌B' },
];

export const MOCK_CATEGORIES = [
  { id: 'cat1', name: '夹胶中空' },
  { id: 'cat2', name: '双层中空' },
  { id: 'cat3', name: '三层中空' },
  { id: 'cat4', name: '单钢' },
  { id: 'cat5', name: '双夹胶中空' },
  { id: 'cat6', name: '夹胶' },
  { id: 'cat7', name: '普玻' },
  { id: 'cat8', name: '单层中空' },
];

export interface MaterialSlot {
  key: string;
  label: string;
  required: boolean;
  options: { value: string; label: string; tooltip?: string }[];
  defaultValue?: string;
}

/* ---- 原料设置弹框数据 ---- */
export interface MaterialManufacturer {
  id: string;
  name: string;
}

export interface MaterialDetail {
  value: string;
  label: string;
  manufacturers: MaterialManufacturer[];
}

export interface MaterialSpecSection {
  title: string;
  tags: string[];
}

/** 每种原料的规格属性分类（标签网格） */
export const MOCK_MATERIAL_SPEC_SECTIONS: Record<string, MaterialSpecSection[]> = {
  glass1: [
    { title: '制造商', tags: ['信义', '南玻', '旗滨', '金晶'] },
  ],
  glass2: [
    { title: '制造商', tags: ['信义', '南玻', '旗滨'] },
  ],
  glass3: [
    { title: '制造商', tags: ['信义', '南玻', '金晶'] },
  ],
  film1: [
    { title: '制造商', tags: ['杜邦', '积水'] },
  ],
  spacer1: [
    { title: '工艺', tags: ['插角', '折弯'] },
  ],
  gas1: [
    { title: '制造商', tags: ['林德'] },
  ],
  sealant1: [
    { title: '制造商', tags: ['白云', '之江'] },
    { title: '类型', tags: ['结构胶', '密封胶', '中空胶'] },
  ],
};

export const MOCK_MATERIAL_DETAILS: Record<string, MaterialDetail[]> = {
  glass1: [
    { value: 'g1', label: '5mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }, { id: 'mf2', name: '南玻' }, { id: 'mf3', name: '旗滨' }] },
    { value: 'g2', label: '6mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }, { id: 'mf4', name: '金晶' }] },
    { value: 'g3', label: '8mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }, { id: 'mf2', name: '南玻' }] },
  ],
  glass2: [
    { value: 'g1', label: '5mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }, { id: 'mf2', name: '南玻' }] },
    { value: 'g2', label: '6mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }] },
    { value: 'g3', label: '8mm白玻', manufacturers: [{ id: 'mf2', name: '南玻' }, { id: 'mf3', name: '旗滨' }] },
  ],
  glass3: [
    { value: 'g1', label: '5mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }] },
    { value: 'g2', label: '6mm白玻', manufacturers: [{ id: 'mf2', name: '南玻' }, { id: 'mf4', name: '金晶' }] },
    { value: 'g3', label: '8mm白玻', manufacturers: [{ id: 'mf1', name: '信义' }, { id: 'mf3', name: '旗滨' }] },
  ],
  film1: [
    { value: 'f1', label: '0.38mmPVB', manufacturers: [{ id: 'mf5', name: '杜邦' }, { id: 'mf6', name: '积水' }] },
    { value: 'f2', label: '0.76mmPVB', manufacturers: [{ id: 'mf5', name: '杜邦' }] },
    { value: 'f3', label: '1.14mmPVB', manufacturers: [{ id: 'mf5', name: '杜邦' }, { id: 'mf6', name: '积水' }] },
  ],
  spacer1: [
    { value: 'sp1', label: '12A银铝', manufacturers: [{ id: 'mf7', name: '泰诺风' }, { id: 'mf8', name: '超日' }] },
    { value: 'sp2', label: '12A黑铝', manufacturers: [{ id: 'mf7', name: '泰诺风' }] },
    { value: 'sp3', label: '20A银铝', manufacturers: [{ id: 'mf8', name: '超日' }] },
    { value: 'sp4', label: '20A黑铝', manufacturers: [{ id: 'mf7', name: '泰诺风' }, { id: 'mf8', name: '超日' }] },
  ],
  gas1: [
    { value: 'ga1', label: '氩气', manufacturers: [{ id: 'mf9', name: '林德' }] },
    { value: 'ga2', label: '氪气', manufacturers: [{ id: 'mf9', name: '林德' }] },
  ],
  sealant1: [
    { value: 'se1', label: '硅酮胶', manufacturers: [{ id: 'mf10', name: '白云' }, { id: 'mf11', name: '之江' }] },
    { value: 'se2', label: '聚硫胶', manufacturers: [{ id: 'mf10', name: '白云' }] },
  ],
};

export const MOCK_MATERIAL_SLOTS: Record<string, MaterialSlot[]> = {
  cat1: [
    { key: 'glass1', label: '玻璃', required: true, options: [{ value: 'g1', label: '5mm白玻', tooltip: '厚: 5mm' }, { value: 'g2', label: '6mm白玻', tooltip: '厚: 6mm' }, { value: 'g3', label: '8mm白玻', tooltip: '厚: 8mm' }], defaultValue: 'g1' },
    { key: 'film1', label: '胶片', required: true, options: [{ value: 'f1', label: '0.38mmPVB', tooltip: '厚: 0.38mm' }, { value: 'f2', label: '0.76mmPVB', tooltip: '厚: 0.76mm' }, { value: 'f3', label: '1.14mmPVB', tooltip: '厚: 1.14mm' }], defaultValue: 'f1' },
    { key: 'glass2', label: '玻璃', required: true, options: [{ value: 'g1', label: '5mm白玻', tooltip: '厚: 5mm' }, { value: 'g2', label: '6mm白玻', tooltip: '厚: 6mm' }, { value: 'g3', label: '8mm白玻', tooltip: '厚: 8mm' }], defaultValue: 'g1' },
    { key: 'spacer1', label: '间隔条', required: true, options: [{ value: 'sp1', label: '12A银铝', tooltip: '宽: 12mm' }, { value: 'sp2', label: '12A黑铝', tooltip: '宽: 12mm' }, { value: 'sp3', label: '20A银铝', tooltip: '宽: 20mm' }, { value: 'sp4', label: '20A黑铝', tooltip: '宽: 20mm' }], defaultValue: 'sp1' },
    { key: 'gas1', label: '气体', required: false, options: [{ value: 'ga1', label: '氩气', tooltip: '类型: 惰性气体' }, { value: 'ga2', label: '氪气', tooltip: '类型: 惰性气体' }] },
    { key: 'sealant1', label: '密封胶', required: false, options: [{ value: 'se1', label: '硅酮胶', tooltip: '类型: 硅酮' }, { value: 'se2', label: '聚硫胶', tooltip: '类型: 聚硫' }] },
    { key: 'glass3', label: '玻璃', required: true, options: [{ value: 'g1', label: '5mm白玻', tooltip: '厚: 5mm' }, { value: 'g2', label: '6mm白玻', tooltip: '厚: 6mm' }, { value: 'g3', label: '8mm白玻', tooltip: '厚: 8mm' }], defaultValue: 'g1' },
  ],
  cat2: [
    { key: 'glass1', label: '玻璃', required: true, options: [{ value: 'g1', label: '5mm白玻', tooltip: '厚: 5mm' }, { value: 'g2', label: '6mm白玻', tooltip: '厚: 6mm' }], defaultValue: 'g1' },
    { key: 'spacer1', label: '间隔条', required: true, options: [{ value: 'sp1', label: '12A银铝', tooltip: '宽: 12mm' }, { value: 'sp2', label: '12A黑铝', tooltip: '宽: 12mm' }], defaultValue: 'sp1' },
    { key: 'gas1', label: '气体', required: false, options: [{ value: 'ga1', label: '氩气', tooltip: '类型: 惰性气体' }] },
    { key: 'sealant1', label: '密封胶', required: false, options: [{ value: 'se1', label: '硅酮胶', tooltip: '类型: 硅酮' }] },
    { key: 'glass2', label: '玻璃', required: true, options: [{ value: 'g1', label: '5mm白玻', tooltip: '厚: 5mm' }, { value: 'g2', label: '6mm白玻', tooltip: '厚: 6mm' }], defaultValue: 'g1' },
  ],
};

/** 各分类对应的玻璃层数（由 material_types 中 special_material=glass 的数量推导） */
export const MOCK_CATEGORY_GLASS_COUNT: Record<string, number> = {
  cat1: 3,  // 夹胶中空: glass1 + glass2 + glass3
  cat2: 2,  // 双层中空: glass1 + glass2
  cat3: 3,  // 三层中空
  cat4: 1,  // 单钢
  cat5: 4,  // 双夹胶中空
  cat6: 2,  // 夹胶
  cat7: 1,  // 普玻
  cat8: 2,  // 单层中空
};

/* ---- 异形图形设置 ---- */
export type ShapeDrawMode = 'sheet' | 'hole' | 'notch';

export interface ShapeItem {
  key: string;
  name: string;
  category: string;
  svgPath: string;
  svgViewBox: string;
  defaultDimensions: Record<string, number>;
}

/** 画布上的图形实例 */
export interface CanvasShape {
  id: string;
  type: string;
  name: string;
  svgPath: string;
  svgViewBox: string;
  position: { x: number; y: number };
  dimensions: Record<string, number>;
  composeOp: 'union' | 'subtract';
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  /** 确认时自动生成的描述文本（可选，仅输出时附加） */
  description?: string;
  /**
   * COMPOUND 形状的派生元数据（与原系统一致）
   * 当多个形状通过布尔运算合成时，生成一个 derived shape 记录操作信息
   */
  derived?: {
    op: 'union' | 'subtract' | 'compose';
    sourceIds: string[];
    key: string;
    root?: boolean;
  };
}

/** 尺寸参数中文标签 */
export const SHAPE_DIMENSION_LABELS: Record<string, string> = {
  width: '宽度', height: '高度', radius: '半径', sideLength: '边长',
  sides: '边数', a: '边1', b: '边2', c: '边3',
  topBase: '上底', bottomBase: '下底', outerRadius: '外径', innerRadius: '内径',
  outerWidth: '外宽', outerHeight: '外高', innerWidth: '内宽', innerHeight: '内高',
  baseLength: '底边长', angle: '角度', archHeight: '拱高',
  notchWidth: '缺口宽度', notchDepth: '缺口深度', topWidth: '顶部宽度',
  bottomHeight: '底部高度', roofHeight: '屋顶高度', cutSize: '缺角尺寸',
  leftEdge: '左边', rightEdge: '右边', topEdge: '顶边', bottomEdge: '底边',
};

/** 异形完整图形列表（48 shapes across 9 categories） */
export const MOCK_SHAPE_CATEGORIES: ShapeItem[] = [
  // ---- 常用图形 (common) ----
  { key: 'rectangle', name: '直角矩形', category: 'common', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H45 V35 H5 Z', defaultDimensions: { width: 100, height: 80 } },
  { key: 'triangle', name: '三角形', category: 'common', svgViewBox: '0 0 50 44', svgPath: 'M25 4 L46 40 H4 Z', defaultDimensions: { a: 100, b: 100, c: 100 } },
  { key: 'rightTriangle', name: '直角三角形', category: 'common', svgViewBox: '0 0 50 44', svgPath: 'M5 40 L5 5 L45 40 Z', defaultDimensions: { a: 80, b: 60 } },

  // ---- 多边形 (polygon) ----
  { key: 'rectangle_p', name: '直角矩形', category: 'polygon', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H45 V35 H5 Z', defaultDimensions: { width: 100, height: 80 } },
  { key: 'roundedRectangle', name: '圆角矩形', category: 'polygon', svgViewBox: '0 0 50 40', svgPath: 'M10 5 H40 Q45 5 45 10 V30 Q45 35 40 35 H10 Q5 35 5 30 V10 Q5 5 10 5 Z', defaultDimensions: { width: 100, height: 80, radius: 10 } },
  { key: 'square', name: '正方形', category: 'polygon', svgViewBox: '0 0 44 44', svgPath: 'M5 5 H39 V39 H5 Z', defaultDimensions: { width: 80 } },
  { key: 'diamond', name: '菱形', category: 'polygon', svgViewBox: '0 0 50 50', svgPath: 'M25 4 L46 25 L25 46 L4 25 Z', defaultDimensions: { sideLength: 80, angle: 60 } },
  { key: 'pentagon', name: '5边形', category: 'polygon', svgViewBox: '0 0 50 48', svgPath: 'M25 3 L47 18 L39 44 H11 L3 18 Z', defaultDimensions: { sideLength: 50 } },
  { key: 'hexagon', name: '6边形', category: 'polygon', svgViewBox: '0 0 50 44', svgPath: 'M13 4 H37 L49 22 L37 40 H13 L1 22 Z', defaultDimensions: { sideLength: 50 } },
  { key: 'octagon', name: '8边形', category: 'polygon', svgViewBox: '0 0 50 50', svgPath: 'M17 3 H33 L47 17 V33 L33 47 H17 L3 33 V17 Z', defaultDimensions: { sides: 8, sideLength: 40 } },
  { key: 'regularPolygon', name: '正多边形', category: 'polygon', svgViewBox: '0 0 50 48', svgPath: 'M25 3 L47 18 L39 44 H11 L3 18 Z', defaultDimensions: { sides: 5, sideLength: 50 } },
  { key: 'freePolygon', name: '自由多边形', category: 'polygon', svgViewBox: '0 0 50 44', svgPath: 'M5 38 L15 5 L40 5 L45 25 L30 40 Z', defaultDimensions: { width: 100, height: 80 } },

  // ---- 三角形 (triangle) ----
  { key: 'triangle_t', name: '三角形', category: 'triangle', svgViewBox: '0 0 50 44', svgPath: 'M25 4 L46 40 H4 Z', defaultDimensions: { a: 100, b: 100, c: 100 } },
  { key: 'rightTriangle_t', name: '直角三角形', category: 'triangle', svgViewBox: '0 0 50 44', svgPath: 'M5 40 L5 5 L45 40 Z', defaultDimensions: { a: 80, b: 60 } },
  { key: 'isoscelesTriangle', name: '等腰三角形', category: 'triangle', svgViewBox: '0 0 50 44', svgPath: 'M25 4 L44 40 H6 Z', defaultDimensions: { width: 100, height: 80 } },
  { key: 'equilateralTriangle', name: '等边三角形', category: 'triangle', svgViewBox: '0 0 50 46', svgPath: 'M25 3 L47 42 H3 Z', defaultDimensions: { sideLength: 100 } },

  // ---- 圆弧 (arc) ----
  { key: 'circle', name: '圆形', category: 'arc', svgViewBox: '0 0 44 44', svgPath: 'M22 4 A18 18 0 1 1 22 40 A18 18 0 1 1 22 4 Z', defaultDimensions: { radius: 50 } },
  { key: 'circleHalf', name: '1/2圆', category: 'arc', svgViewBox: '0 0 44 28', svgPath: 'M4 24 A18 18 0 0 1 40 24 Z', defaultDimensions: { radius: 50 } },
  { key: 'circleQuarter', name: '1/4圆', category: 'arc', svgViewBox: '0 0 30 30', svgPath: 'M4 26 A22 22 0 0 1 26 4 V26 Z', defaultDimensions: { radius: 50 } },
  { key: 'circleSixth', name: '1/6圆', category: 'arc', svgViewBox: '0 0 30 30', svgPath: 'M4 26 A22 22 0 0 1 15 7 L26 26 Z', defaultDimensions: { radius: 50 } },
  { key: 'ellipse', name: '椭圆', category: 'arc', svgViewBox: '0 0 54 38', svgPath: 'M27 4 A23 15 0 1 1 27 34 A23 15 0 1 1 27 4 Z', defaultDimensions: { width: 120, height: 80 } },
  { key: 'ellipseHalf', name: '1/2椭圆(上下)', category: 'arc', svgViewBox: '0 0 54 24', svgPath: 'M4 20 A23 16 0 0 1 50 20 Z', defaultDimensions: { width: 120, height: 80 } },
  { key: 'ellipseHalfVertical', name: '1/2椭圆(左右)', category: 'arc', svgViewBox: '0 0 30 44', svgPath: 'M4 4 V40 A22 18 0 0 0 4 4 Z', defaultDimensions: { width: 120, height: 80 } },
  { key: 'ellipseQuarter', name: '1/4椭圆', category: 'arc', svgViewBox: '0 0 34 28', svgPath: 'M4 24 A28 20 0 0 1 30 4 V24 Z', defaultDimensions: { width: 120, height: 80 } },
  { key: 'arch', name: '拱形', category: 'arc', svgViewBox: '0 0 44 44', svgPath: 'M5 40 V18 Q5 4 22 4 Q39 4 39 18 V40 Z', defaultDimensions: { width: 100, height: 100, archHeight: 30 } },

  // ---- 环形 (ring) ----
  { key: 'ring', name: '圆环', category: 'ring', svgViewBox: '0 0 44 44', svgPath: 'M22 2 A20 20 0 1 1 22 42 A20 20 0 1 1 22 2 Z M22 12 A10 10 0 1 0 22 32 A10 10 0 1 0 22 12 Z', defaultDimensions: { outerRadius: 60, innerRadius: 40 } },
  { key: 'ringHalf', name: '1/2圆环', category: 'ring', svgViewBox: '0 0 44 26', svgPath: 'M2 24 A20 20 0 0 1 42 24 H32 A10 10 0 0 0 12 24 Z', defaultDimensions: { outerRadius: 60, innerRadius: 40 } },
  { key: 'ringQuarter', name: '1/4圆环', category: 'ring', svgViewBox: '0 0 30 30', svgPath: 'M4 28 A24 24 0 0 1 28 4 V14 A14 14 0 0 0 14 28 Z', defaultDimensions: { outerRadius: 60, innerRadius: 40 } },
  { key: 'ringSixth', name: '1/6圆环', category: 'ring', svgViewBox: '0 0 32 32', svgPath: 'M4 28 A24 24 0 0 1 16 7 L21 16 A14 14 0 0 0 14 28 Z', defaultDimensions: { outerRadius: 60, innerRadius: 40 } },

  // ---- 梯形 (trapezoid) ----
  { key: 'trapezoid', name: '等腰梯形', category: 'trapezoid', svgViewBox: '0 0 50 36', svgPath: 'M12 4 H38 L46 32 H4 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid1', name: '梯形1', category: 'trapezoid', svgViewBox: '0 0 50 36', svgPath: 'M4 32 L46 32 L46 4 L21 4 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid2', name: '梯形2', category: 'trapezoid', svgViewBox: '0 0 36 50', svgPath: 'M32 46 L32 4 L4 4 L4 29 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid3', name: '梯形3', category: 'trapezoid', svgViewBox: '0 0 50 36', svgPath: 'M46 4 L4 4 L4 32 L29 32 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid4', name: '梯形4', category: 'trapezoid', svgViewBox: '0 0 36 50', svgPath: 'M4 4 L4 46 L32 46 L32 21 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid5', name: '梯形5', category: 'trapezoid', svgViewBox: '0 0 50 36', svgPath: 'M4 32 L46 32 L29 4 L4 4 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid6', name: '梯形6', category: 'trapezoid', svgViewBox: '0 0 36 50', svgPath: 'M32 46 L32 4 L4 21 L4 46 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid7', name: '梯形7', category: 'trapezoid', svgViewBox: '0 0 50 36', svgPath: 'M46 4 L4 4 L21 32 L46 32 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },
  { key: 'trapezoid8', name: '梯形8', category: 'trapezoid', svgViewBox: '0 0 36 50', svgPath: 'M4 4 L4 46 L32 29 L32 4 Z', defaultDimensions: { topBase: 60, bottomBase: 100, height: 80 } },

  // ---- 缺角 (notch) ----
  { key: 'notch1', name: '缺角1', category: 'notch', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H30 V20 H45 V35 H5 Z', defaultDimensions: { outerWidth: 120, outerHeight: 100, innerWidth: 60, innerHeight: 50 } },
  { key: 'notch2', name: '缺角2', category: 'notch', svgViewBox: '0 0 50 40', svgPath: 'M20 5 H45 V35 H5 V20 H20 Z', defaultDimensions: { outerWidth: 120, outerHeight: 100, innerWidth: 60, innerHeight: 50 } },
  { key: 'notch3', name: '缺角3', category: 'notch', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H45 V20 H30 V35 H5 Z', defaultDimensions: { outerWidth: 120, outerHeight: 100, innerWidth: 60, innerHeight: 50 } },
  { key: 'notch4', name: '缺角4', category: 'notch', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H45 V35 H20 V20 H5 Z', defaultDimensions: { outerWidth: 120, outerHeight: 100, innerWidth: 60, innerHeight: 50 } },

  // ---- 其他 (other) ----
  { key: 'concave', name: '凹形', category: 'other', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H20 V18 H30 V5 H45 V35 H5 Z', defaultDimensions: { width: 100, height: 80, notchWidth: 40, notchDepth: 30 } },
  { key: 'convex', name: '凸形', category: 'other', svgViewBox: '0 0 50 44', svgPath: 'M5 18 H18 V5 H32 V18 H45 V40 H5 Z', defaultDimensions: { width: 100, height: 100, topWidth: 40, bottomHeight: 60 } },
  { key: 'triangleTop', name: '三角顶', category: 'other', svgViewBox: '0 0 50 44', svgPath: 'M5 20 L25 4 L45 20 V40 H5 Z', defaultDimensions: { width: 100, height: 100, roofHeight: 40 } },

  // ---- 特殊形状 (special, 不在 SHAPE_CATEGORY_ORDER 中，不渲染) ----
  { key: 'cornerCutRect', name: '缺角矩形', category: 'special', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H35 L45 15 V35 H5 Z', defaultDimensions: { leftEdge: 80, bottomEdge: 100, rightEdge: 60, topEdge: 60 } },
  { key: 'parallelogram', name: '平行四边形', category: 'special', svgViewBox: '0 0 54 36', svgPath: 'M14 4 H48 L40 32 H4 Z', defaultDimensions: { baseLength: 100, height: 60, angle: 60 } },
];

/** 图形分类展示顺序（不含 common，common 单独展示） */
export const SHAPE_CATEGORY_ORDER = ['polygon', 'arc', 'ring', 'triangle', 'trapezoid', 'notch', 'other'];

/** 分类名称映射 */
export const SHAPE_CATEGORY_NAMES: Record<string, string> = {
  polygon: '多边形',
  triangle: '三角形',
  trapezoid: '梯形',
  notch: '缺角',
  ring: '环形',
  arc: '圆弧',
  special: '特殊形状',
  other: '其他',
};

/** 孔位图形列表 */
export const HOLE_SHAPE_LIST: ShapeItem[] = [
  { key: 'hole_circle', name: '圆形孔', category: 'hole', svgViewBox: '0 0 44 44', svgPath: 'M22 4 A18 18 0 1 1 22 40 A18 18 0 1 1 22 4 Z', defaultDimensions: { radius: 10 } },
  { key: 'hole_triangle', name: '三角形孔', category: 'hole', svgViewBox: '0 0 50 44', svgPath: 'M25 4 L46 40 H4 Z', defaultDimensions: { a: 20, b: 20, c: 20 } },
  { key: 'hole_rightTriangle', name: '直角三角形孔', category: 'hole', svgViewBox: '0 0 50 44', svgPath: 'M5 40 L5 5 L45 40 Z', defaultDimensions: { a: 20, b: 20 } },
  { key: 'hole_cornerCutRect', name: '缺角矩形孔', category: 'hole', svgViewBox: '0 0 50 40', svgPath: 'M5 5 H35 L45 15 V35 H5 Z', defaultDimensions: { width: 20, height: 15, cutSize: 3 } },
];

/** 缺口图形列表 */
export const NOTCH_SHAPE_LIST: ShapeItem[] = [
  { key: 'notch_arc', name: '圆弧缺口', category: 'notch_mode', svgViewBox: '0 0 44 28', svgPath: 'M4 24 A18 18 0 0 1 40 24', defaultDimensions: { width: 20, height: 5 } },
  { key: 'notch_rect', name: '矩形缺口', category: 'notch_mode', svgViewBox: '0 0 44 28', svgPath: 'M6 24 V6 H38 V24', defaultDimensions: { width: 20, height: 5 } },
  { key: 'notch_triangle', name: '三角形缺口', category: 'notch_mode', svgViewBox: '0 0 44 28', svgPath: 'M6 24 L22 4 L38 24', defaultDimensions: { width: 20, height: 5 } },
];

/** 系列选项 */
export const MOCK_SERIES_OPTIONS = [
  { value: '', label: '请选择' },
  { value: '55系列', label: '55系列' },
  { value: '60系列', label: '60系列' },
  { value: '65系列', label: '65系列' },
  { value: '70系列', label: '70系列' },
  { value: '80系列', label: '80系列' },
];

export const MOCK_MATERIALS = [
  { value: 'm1', label: '超白浮法 5mm' },
  { value: 'm2', label: '普白浮法 5mm' },
  { value: 'm3', label: '超白浮法 8mm' },
];

export const MOCK_PROCESS_GROUPS: ProcessGroup[] = [
  { groupKey: 'jiajiao_fengbian', groupName: '夹胶封边', items: [
    { id: 't01', name: '夹胶封边', unitPrice: 8 },
  ] },
  { groupKey: 'rewan', groupName: '热弯', items: [
    { id: 't02', name: '热弯', unitPrice: 30 },
  ] },
  { groupKey: 'jiange_tiao', groupName: '间隔条加工', items: [
    { id: 't03', name: '折弯', unitPrice: 5 },
    { id: 't04', name: '插角', unitPrice: 3 },
  ] },
  { groupKey: 'junzhi', groupName: '均质', items: [
    { id: 't05', name: '均质', unitPrice: 12, multi_layer_unified: true },
  ] },
  { groupKey: 'ganghua', groupName: '钢化', items: [
    { id: 't06', name: '全钢化', unitPrice: 15 },
    { id: 't07', name: '半钢化', unitPrice: 10 },
  ] },
  { groupKey: 'mosha', groupName: '磨砂', items: [
    { id: 't08', name: '单面磨砂', unitPrice: 18, material_type_id: 'glass' },
  ] },
  { groupKey: 'yusha', groupName: '玉砂', items: [
    { id: 't09', name: '单面玉砂', unitPrice: 20, material_type_id: 'glass' },
    { id: 't10', name: '双面玉砂', unitPrice: 35, material_type_id: 'glass' },
  ] },
  { groupKey: 'kaique', groupName: '开缺', items: [
    { id: 't11', name: '开缺', unitPrice: 25, special_procedure: 'notch' },
  ] },
  { groupKey: 'kaikong', groupName: '开孔', items: [
    { id: 't12', name: '开孔', unitPrice: 20, special_procedure: 'hole' },
  ] },
  { groupKey: 'daojiao', groupName: '倒角', items: [
    { id: 't13', name: '倒角', unitPrice: 6 },
  ] },
  { groupKey: 'mobian', groupName: '磨边', items: [
    { id: 't14', name: '粗磨', unitPrice: 8 },
    { id: 't15', name: '精磨', unitPrice: 12 },
    { id: 't16', name: '抛光', unitPrice: 16 },
  ] },
  { groupKey: 'qiege', groupName: '切割', items: [
    { id: 't17', name: '直线切割', unitPrice: 5 },
    { id: 't18', name: '异形切割', unitPrice: 15 },
  ] },
  { groupKey: 'boli_biao', groupName: '玻璃标', items: [
    { id: 't19', name: '玻璃标', unitPrice: 2, special_procedure: 'labeling' },
  ] },
];

/* ---- 玻璃标配置 ---- */
export interface LabelConfig {
  labelName?: string;
  labelNumber?: string;
  labelWidth?: number;
  labelHeight?: number;
  printPosition?: string;
  horizontalMargin?: number;
  verticalMargin?: number;
  labelMirror?: string;
}

export const MOCK_LABEL_NAME_OPTIONS = [
  { value: 'CE认证标', label: 'CE认证标' },
  { value: 'CCC认证标', label: 'CCC认证标' },
  { value: '企业LOGO标', label: '企业LOGO标' },
  { value: '3C标识', label: '3C标识' },
];

export const MOCK_LABEL_NUMBER_OPTIONS = [
  { value: 'BZ-001', label: 'BZ-001' },
  { value: 'BZ-002', label: 'BZ-002' },
  { value: 'BZ-003', label: 'BZ-003' },
];

export const MOCK_PRINT_POSITION_OPTIONS = [
  { value: 'top-left', label: '左上' },
  { value: 'top-right', label: '右上' },
  { value: 'bottom-left', label: '左下' },
  { value: 'bottom-right', label: '右下' },
  { value: 'center', label: '居中' },
];

export const MOCK_MIRROR_OPTIONS = [
  { value: 'none', label: '不镜像' },
  { value: 'horizontal', label: '水平镜像' },
  { value: 'vertical', label: '垂直镜像' },
];

export const JOKES = [
  '为什么程序员总是分不清万圣节和圣诞节？因为 Oct 31 == Dec 25。',
  '我买了一双会说话的鞋，结果它只会说"脚臭"。',
  '为什么数学书总是不开心？因为它有太多问题了。',
  '问：什么动物最容易摔倒？答：狐狸，因为它很狡猾（脚滑）。',
  '为什么海水是咸的？因为鱼都在里面流汗。',
  '一只蜗牛骑在乌龟背上说：哇，好快啊！',
  '为什么自行车站不起来？因为它太"二"了（two-tired）。',
  '三个臭皮匠凑在一起，味道更大了。',
  '为什么鱼不会打篮球？因为它们怕上网。',
];

export const MOCK_EXCEL_HTML = `<table style="border-collapse:collapse;width:100%">
<thead><tr style="background:#f7f8fa">
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">产品名称</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">宽(mm)</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">高(mm)</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">数量</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">备注</th>
</tr></thead>
<tbody>
<tr data-row-index="0"><td style="border:1px solid #e5e6eb;padding:6px 10px">5mm超白浮法</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1000</td><td style="border:1px solid #e5e6eb;padding:6px 10px">2000</td><td style="border:1px solid #e5e6eb;padding:6px 10px">10</td><td style="border:1px solid #e5e6eb;padding:6px 10px">钢化</td></tr>
<tr data-row-index="1"><td style="border:1px solid #e5e6eb;padding:6px 10px">5mm超白浮法</td><td style="border:1px solid #e5e6eb;padding:6px 10px">800</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1500</td><td style="border:1px solid #e5e6eb;padding:6px 10px">5</td><td style="border:1px solid #e5e6eb;padding:6px 10px">钢化</td></tr>
<tr data-row-index="2"><td style="border:1px solid #e5e6eb;padding:6px 10px">5mm超白浮法</td><td style="border:1px solid #e5e6eb;padding:6px 10px">600</td><td style="border:1px solid #e5e6eb;padding:6px 10px">900</td><td style="border:1px solid #e5e6eb;padding:6px 10px">20</td><td style="border:1px solid #e5e6eb;padding:6px 10px"></td></tr>
<tr data-row-index="3"><td style="border:1px solid #e5e6eb;padding:6px 10px">5+12A+5中空</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1200</td><td style="border:1px solid #e5e6eb;padding:6px 10px">2400</td><td style="border:1px solid #e5e6eb;padding:6px 10px">8</td><td style="border:1px solid #e5e6eb;padding:6px 10px">磨边</td></tr>
<tr data-row-index="4"><td style="border:1px solid #e5e6eb;padding:6px 10px">5+12A+5中空</td><td style="border:1px solid #e5e6eb;padding:6px 10px">500</td><td style="border:1px solid #e5e6eb;padding:6px 10px">500</td><td style="border:1px solid #e5e6eb;padding:6px 10px">3</td><td style="border:1px solid #e5e6eb;padding:6px 10px">异形</td></tr>
</tbody></table>`;

export const MOCK_ORDERS_2: OrderProduct[] = [
  {
    id: '10', categoryName: '平板玻璃', productName: '8mm 钢化玻璃',
    specifications: [
      { id: 's10', shape: '矩形', width: 1200, height: 1800, quantity: 15, area: 2.16, unitPrice: 95, totalPrice: 3078, processes: [{ id: 't06', name: '全钢化', unitPrice: 15 }], selected: true },
      { id: 's11', shape: '矩形', width: 900, height: 1200, quantity: 8, area: 1.08, unitPrice: 95, totalPrice: 820.8, processes: [], selected: true },
    ], selected: true,
  },
  {
    id: '11', categoryName: '中空玻璃', productName: '6+12A+6 中空玻璃',
    specifications: [
      { id: 's12', shape: '矩形', width: 1500, height: 2000, quantity: 6, area: 3.0, unitPrice: 130, totalPrice: 2340, processes: [{ id: 't15', name: '精磨', unitPrice: 12 }], selected: true },
    ], selected: true,
  },
];

const MOCK_EXCEL_HTML_2 = `<table style="border-collapse:collapse;width:100%">
<thead><tr style="background:#f7f8fa">
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">产品名称</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">宽(mm)</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">高(mm)</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">数量</th>
<th style="border:1px solid #e5e6eb;padding:6px 10px;text-align:left">备注</th>
</tr></thead>
<tbody>
<tr data-row-index="0"><td style="border:1px solid #e5e6eb;padding:6px 10px">8mm钢化</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1200</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1800</td><td style="border:1px solid #e5e6eb;padding:6px 10px">15</td><td style="border:1px solid #e5e6eb;padding:6px 10px">钢化</td></tr>
<tr data-row-index="1"><td style="border:1px solid #e5e6eb;padding:6px 10px">8mm钢化</td><td style="border:1px solid #e5e6eb;padding:6px 10px">900</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1200</td><td style="border:1px solid #e5e6eb;padding:6px 10px">8</td><td style="border:1px solid #e5e6eb;padding:6px 10px"></td></tr>
<tr data-row-index="2"><td style="border:1px solid #e5e6eb;padding:6px 10px">6+12A+6中空</td><td style="border:1px solid #e5e6eb;padding:6px 10px">1500</td><td style="border:1px solid #e5e6eb;padding:6px 10px">2000</td><td style="border:1px solid #e5e6eb;padding:6px 10px">6</td><td style="border:1px solid #e5e6eb;padding:6px 10px">精磨</td></tr>
</tbody></table>`;

const MOCK_EXCEL_HEADERS = ['产品名称', '宽(mm)', '高(mm)', '数量', '备注'];

const MOCK_EXCEL_ROW_DATA_1: Record<string, Record<string, string>> = {
  '0': { '产品名称': '5mm超白浮法', '宽(mm)': '1000', '高(mm)': '2000', '数量': '10', '备注': '钢化' },
  '1': { '产品名称': '5mm超白浮法', '宽(mm)': '800', '高(mm)': '1500', '数量': '5', '备注': '钢化' },
  '2': { '产品名称': '5mm超白浮法', '宽(mm)': '600', '高(mm)': '900', '数量': '20', '备注': '' },
  '3': { '产品名称': '5+12A+5中空', '宽(mm)': '1200', '高(mm)': '2400', '数量': '8', '备注': '磨边' },
  '4': { '产品名称': '5+12A+5中空', '宽(mm)': '500', '高(mm)': '500', '数量': '3', '备注': '异形' },
};

const MOCK_EXCEL_ROW_DATA_2: Record<string, Record<string, string>> = {
  '0': { '产品名称': '8mm钢化', '宽(mm)': '1200', '高(mm)': '1800', '数量': '15', '备注': '钢化' },
  '1': { '产品名称': '8mm钢化', '宽(mm)': '900', '高(mm)': '1200', '数量': '8', '备注': '' },
  '2': { '产品名称': '6+12A+6中空', '宽(mm)': '1500', '高(mm)': '2000', '数量': '6', '备注': '精磨' },
};

const MOCK_DATA_SETS = [
  { orders: MOCK_ORDERS, html: MOCK_EXCEL_HTML, excelHeaders: MOCK_EXCEL_HEADERS, excelRowData: MOCK_EXCEL_ROW_DATA_1 },
  { orders: MOCK_ORDERS_2, html: MOCK_EXCEL_HTML_2, excelHeaders: MOCK_EXCEL_HEADERS, excelRowData: MOCK_EXCEL_ROW_DATA_2 },
];

export function createMockFileResults(fileInfos: UploadedFileInfo[]): AIFileResult[] {
  return fileInfos.map((fi, i) => {
    const isImage = fi.fileType === 'image';
    const dataSet = MOCK_DATA_SETS[i % MOCK_DATA_SETS.length];
    const orders: OrderProduct[] = JSON.parse(JSON.stringify(dataSet!.orders));

    if (!isImage) {
      let globalIdx = 0;
      for (const product of orders) {
        for (const spec of product.specifications) {
          spec.excelRow = dataSet!.excelRowData[String(globalIdx)] ?? undefined;
          globalIdx++;
        }
      }
    }

    return {
      key: `file_${Date.now()}_${i}`,
      title: `订单${i + 1}`,
      fileInfo: fi,
      orders,
      previewHtml: isImage ? null : dataSet!.html,
      excelHeaders: isImage ? undefined : dataSet!.excelHeaders,
      excelRowData: isImage ? undefined : dataSet!.excelRowData,
    };
  });
}
