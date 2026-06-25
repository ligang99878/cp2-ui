/**
 * 排程 API 类型定义（Scheduling API Type Definitions）
 *
 * 从 scheduling-api.ts 提取的类型定义，
 * 供 scheduling-api.ts 及相关排程模块引用。
 */

import type { OptimizationSolution, MaterialSummary } from '../scheduling-types';

// ===================== 类型定义 =====================

/** 订单件查询参数 */
export interface OrderPiecesQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  materialType?: string;
  optimizationStatus?: string;
  deliveryDateStart?: string;
  deliveryDateEnd?: string;
  customerId?: string;
}

/** 订单件层级（来自API） */
export interface ApiOrderPieceLayer {
  id: string;
  pieceId: string;
  tenantId: string;
  layerIndex: number;
  layerCode: string;
  materialGroupId: string | null;
  materialName: string | null;
  materialType: string | null;
  materialTypeId: string | null;
  textureId: string | null;
  layerStatus: string;
  currentProcessId: string | null;
  currentProcess: string | null;
  currentTechniqueId: string | null;
  currentTechniqueName: string | null;
  processes: unknown;
  createdAt: string;
  updatedAt: string;
}

/** 订单件（来自API） */
export interface ApiOrderPiece {
  id: string;
  tenantId: string;
  factoryId: string | null;
  workshopId: string | null;
  orderId: string;
  orderProductId: string;
  orderProductItemId: string | null;
  pieceIndex: number;
  pieceNo: string;
  pieceStatus: string;
  currentProcessId: string | null;
  currentProcessName: string | null;
  currentTechniqueId: string | null;
  currentTechniqueName: string | null;
  productCategoryId: string | null;
  productId: string | null;
  shape: string | null;
  sizeMmInternal: string | null;
  sizeMmExternal: string | null;
  processes: unknown;
  deliveryDate: string | null;
  receiverAddress: string | null;
  receiverContact: string | null;
  optimizationStatus: string;
  customFields: Record<string, unknown> | null;
  batch: string | null;
  createdAt: string;
  updatedAt: string;
  layers: ApiOrderPieceLayer[];
}

/** 分页响应 */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** 架查询参数 */
export interface RacksQueryParams {
  page?: number;
  pageSize?: number;
  status?: string;
  mode?: string;
  search?: string;
}

/** 架内生产记录（来自API） */
export interface ApiRackRecord {
  id: string;
  pieceNo: string;
  rackSlotNo: number | null;
  layerIndex: number;
  processStatus: string | null;
  schedulingStatus: string | null;
  currentProcessName: string | null;
  currentTechniqueName: string | null;
  productionParams?: unknown;
  productionBom?: {
    materialName: string | null;
    skuName: string | null;
    processRoute: string | null;
  };
  productionOrder?: {
    orderId: string | null;
    customerName: string | null;
  };
}

/** 架（来自API） */
export interface ApiRack {
  id: string;
  tenantId: string;
  factoryId: string | null;
  workshopId: string | null;
  rackNo: string;
  name: string;
  status: string;
  mode: string;
  sizeCategory: string;
  groupKey: string;
  pieceCount: number;
  totalAreaM2: number;
  rulesSnapshot: unknown;
  createdAt: string;
  updatedAt: string;
  productionRecords?: ApiRackRecord[];
}

/** 优化方案（来自API） */
export interface ApiOptimizationScheme {
  id: string;
  tenantId: string;
  schemeNumber: string;
  status: string;
  optimizationRate: number | null;
  totalArea: number | null;
  totalPieces: number | null;
  batchNumber: string | null;
  priority: number;
  isSelected: boolean;
  selectedAt: string | null;
  selectedBy: string | null;
  scheduledDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  calculationTime: string | null;
  results: unknown;
  description: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  _count?: {
    productionSheets: number;
  };
}

/** 汇总分布项 */
export interface DistributionItem {
  pieceCount: number;
  totalArea: number;
  [key: string]: unknown;
}

/** 订单件汇总响应 */
export interface OrderPieceSummaryResponse {
  materialDistribution: DistributionItem[];
  deliveryDistribution: DistributionItem[];
  processDistribution: DistributionItem[];
}

/** 工序统计单步数据 */
export interface ProcessStepStat {
  ps_step_name: string;
  ps_step_abbr: string;
  ps_piece_count: number;
  ps_total_area: string;
  ps_total_perimeter: string;
  ps_total_weight: string;
  ps_remark: string;
}

/** 标签数据记录 — 后端返回的全量扁平结构 */
export interface LabelDataRecord {
  piece_no: string;
  id_qrcode: string;
  process_card_no: string;
  task_no: string;
  customer_name: string;
  order_no: string;
  product_name: string;
  product_size: string;
  size: string;
  thickness_material: string;
  glass_config: string;
  laminate_pos: string;
  material_name: string;
  layer_code: string;
  process_route: string;
  process_abbr: string;
  quantity: string;
  piece_count_display: string;
  total_quantity: string;
  piece_area: string;
  piece_perimeter: string;
  piece_weight: string;
  total_area: string;
  total_perimeter: string;
  total_weight: string;
  package_req: string;
  packaging_method: string;
  shipping_address: string;
  batch: string;
  special_req: string;
  order_description: string;
  delivery_date: string;
  serial_no: string;
  process_stats?: ProcessStepStat[];
}

/** 原片（库存板材）输入 */
export interface StockSheetInput {
  id: string;
  material: string;
  width: number;
  height: number;
  unitPrice: number;
  pricePerSqm?: number;
  rotationMode?: string;
  availableQuantity?: number;
  cuttingKerf?: number;
  edgeTrim?: number[];
  snapMargin?: number;
}

/** 提交优化方案参数 */
export interface SubmitSchemeParams {
  schemeId: string;
  stockSheets?: StockSheetInput[];
  materialConstraints?: Record<string, { maxStockSizes?: number }>;
  solutionTypes?: string[];
  optionalRackIds?: string[];
  [key: string]: unknown;
}

/** 优化结果响应 */
export interface OptimizationResultResponse {
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'dispatched' | 'done';
  message?: string | null;
  tipMessage?: string;
  solutions: OptimizationSolution[];
  materials: MaterialSummary[];
  productionRecordIds?: string[];
}

/** 撤回优化方案处置 */
export interface WithdrawDisposal {
  recordId: string;
  action: 'stocked' | 'scrapped' | 'staging' | 'unproduced';
}

/** 撤回优化方案参数 */
export interface WithdrawSchemeParams {
  reason?: string;
  disposals?: WithdrawDisposal[];
}
