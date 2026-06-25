import type { OrderContext } from '../../services/mdm';
import type { CanvasShape } from '../ai-order/types';

import type { MaterialTag, MaterialSpu } from '@/types/create-order.types';

export type {
  MaterialTag,
  SizeFieldDef,
  ItemFieldDef,
  MaterialSpu,
  MaterialSlot,
  MaterialOption,
  CategoryTreeNode,
  CustomProductFieldDef,
} from '@/types/create-order.types';

/* ---- 手工录单 类型定义 ---- */

// 工艺项 - 对应数据库 sales_order_item_craft 的核心字段
export interface CraftItem {
  id: string;
  name: string;
  unitPrice: number;
  unit?: string;              // 计价单位，如 '件', 'm²'（包装工艺用）
  layerName?: string;
  processId?: string;       // 工序ID（routing step ID → process_id）
  sortOrder?: number;       // 工序排序号（来自 routingTemplate.steps[].sortOrder）
  pricingMethod?: string;   // 计价方式：'件'|'m²'|'kg'|'米'
  paramValues?: Record<string, string>;  // 工序参数值 {paramCode: value}
}

// 尺寸规格 - 对应数据库 sales_order_item.size_spec JSON
export interface SizeSpec {
  width: number;
  height: number;
}

// 包装物料行（来自生产BOM的包装段）
export interface PackageBomMaterial {
  id: string;                 // 物料ID
  name: string;               // 物料名称，如 '木箱包装'
  category: string;           // 物料分类，如 '装箱', '保护', '标识'
  unitPrice: number;          // 单价
  unit: string;               // 计量单位，如 '件', 'm²', 'kg'
}

// BOM 行数据（对应 sales_order_item_bom）
export interface BomItem {
  slotKey: string;       // 对应槽位 key
  materialId: string;
  materialName: string;
  costUnitPrice: number;
  stdUnitPrice: number;
  measureUnit: string;
  lossRate: number;
}

// 订单明细行 - 对应数据库 sales_order_item 表的核心字段
export interface CreateOrderItem {
  id: string;
  materialTag: MaterialTag;                    // 成品/半成品/原料，对应 material_tag
  materialItemId?: string;                     // MDM 物料ID，用于关联 orderContextCache
  materialTypeId?: string;                     // 物料类型ID（从MDM），对应 material_type_id
  materialTypeName?: string;                   // 物料类型名称，对应 material_type
  materialName: string;                        // 物料品名，对应 material_name
  sizeSpec?: Record<string, number | null>;     // 通用尺寸，key 对应 SizeFieldDef.key，null 表示空值
  shape?: 'rectangle' | 'special';             // 形状（成品/半成品）
  canvasShapes?: CanvasShape[] | null;          // 异形绘图数据
  holes?: CanvasShape[] | null;                  // 开孔绘图数据
  notches?: CanvasShape[] | null;                // 开缺绘图数据
  shapeDisplayLabel?: string | null;            // 异形描述标签，如 "三角形(宽300mm×高400mm)"
  quantity: number;                            // 数量，对应 quantity
  quantityUnit: string;                        // 数量单位，对应 quantity_unit
  actualMeasure?: number;                      // 实际计量，对应 actual_measure
  measure?: number;                            // 计价计量（面积），对应 measure
  measureUnit: string;                         // 计量单位，对应 measure_unit
  unitPrice: number;                           // 单价，对应 material_cust_unit_price
  totalPrice: number;                          // 总价，对应 standard_price
  // 价格分解字段
  materialStdUnitPrice?: number;               // 物料标准售价单价
  materialStdPrice?: number;                   // 物料标准售价
  craftStdPrice?: number;                      // 加工工艺标准售价
  packageStdPrice?: number;                    // 包装工艺标准售价
  craftCustPrice?: number;                     // 加工工艺客户售价
  packageCustPrice?: number;                   // 包装工艺客户售价
  standardPrice?: number;                      // 标准售价 = material + craft + package
  craftProcesses?: CraftItem[];                // 加工工艺，对应 craft_process JSON
  packageProcesses?: CraftItem[];              // 包装工艺，对应 package_process JSON
  bomItems?: BomItem[];                        // BOM 物料列表
  expanded?: boolean;                          // 是否展开 BOM 区域
  selected: boolean;                           // 是否选中（前端状态）
  extFields?: Record<string, string | { label: string; value: string }>;  // 扩展字段（{code: {label, value}} 或兼容旧格式 {code: value}）
  // AI 识别临时字段（不提交后端，_ 前缀标识临时性质）
  _aiExcelRow?: Record<string, string>;        // AI Excel 识别原始行数据
  _aiSourceProductId?: string;                 // 来源 OrderProduct.id
}

/** 异形计价参数 */
export interface SpecialShapePricing {
  areaMethod: 'actual' | 'bounding_rect';    // 异形计价面积：实际面积 / 外接矩形
  actualAreaPercent: number;                  // 实际面积 x N%（仅 actual 时生效）
  boundingRectWidthExpand: number;            // 宽外扩 mm（仅 bounding_rect 时生效）
  boundingRectHeightExpand: number;           // 高外扩 mm（仅 bounding_rect 时生效）
  boundingRectAreaPercentEnabled: boolean;    // 是否启用外接矩形面积百分比规则
  boundingRectAreaPercent: number;            // 外接矩形面积 x N%（仅 bounding_rect 时生效）
  splicableRectPercentEnabled: boolean;       // 是否启用可拼接矩形异形结算面积规则
  splicableRectPercent: number;              // 可拼接矩形异形结算面积：实际面积 x N%
  extraUnitPriceEnabled: boolean;            // 是否启用计价面积加价规则
  extraUnitPrice: number;                    // 计价加价：N 元/㎡
}

// 订单头数据 - 对应数据库 sales_order 表的核心字段
export interface CreateOrderHeader {
  partnerId?: string;                          // 合作伙伴ID，对应 partner_id
  partnerName?: string;                        // 合作伙伴名称，对应 partner_name
  partnerBrandId?: string;                     // 合作伙伴品牌ID，对应 partner_brand_id
  partnerBrandName?: string;                   // 合作伙伴品牌名称，对应 partner_brand_name
  deliveryDate?: string;                       // 交期，对应 delivery_date
  orderType: string;                           // 订单类型：'home' | 'project'，对应 order_type
  deliveryMethod: string;                      // 配送方式：'delivery' | 'pickup'，对应 delivery_method
  priceExecStd: string;                        // 价格执行标准：'tax_included' | 'tax_excluded'，对应 price_exec_std
  taxRate: number;                             // 税率%，对应 tax_rate
  enableMinMeasure: boolean;                   // 是否启用最小计量单位（前端状态）
  minMeasureUnit: number;                      // 最小计量单位值，对应 min_measure_unit
  finishedPricingType: string;                 // 成品计价方式（MDM），如 'area'、'length'、'weight'
  specialShapePricing?: SpecialShapePricing;   // 异形计价参数
}

// 汇总数据 - 对应数据库 sales_order 表的金额相关字段
export interface OrderSummary {
  totalQuantity: number;                       // 总数量，对应 quantity
  totalArea: number;                           // 总面积，对应 measure
  standardPrice: number;                       // 标准售价，对应 standard_price
  customerDiscount: number;                    // 客户优惠，对应 customer_discount
  deliveryDiscount: number;                    // 交期折减，对应 delivery_discount
  dealAmount: number;                          // 成交金额，对应 deal_amount
}

// 物料分类选项 - 对应MDM物料分类数据
export interface MaterialCategory {
  id: string;
  name: string;
  materialTag: MaterialTag;
  defaultUnit: string;                         // 默认数量单位
  defaultMeasureUnit: string;                  // 默认计量单位
}

// 客户选项 - 对应IAM业务伙伴数据
export interface CustomerOption {
  value: string;                               // partner_id
  label: string;                               // partner_name
  contactPerson?: string;                      // 联系人
  contactPhone?: string;                       // 联系电话
}

// 工艺选项（用于工艺选择弹框）
export interface CraftOption {
  id: string;
  name: string;
  unitPrice: number;
  applicableTags: MaterialTag[];               // 适用于哪些物料标签
}

// 表单状态管理
export interface CreateOrderFormState {
  header: CreateOrderHeader;
  items: CreateOrderItem[];
  summary: OrderSummary;
}

// ---- 复制订单到新增页面 ----

/** 复制订单到新增页面的数据传输载体（通过 sessionStorage 传递） */
export interface CopyOrderPayload {
  /** 订单主表数据；null 表示多条记录主表不一致，由用户手动填写 */
  header: CreateOrderHeader | null;
  items: CreateOrderItem[];
  remark?: string;
  attachments?: Array<{ uid: string; name: string; size: number; url?: string }>;
  customerDiscount?: number;
  deliveryDiscount?: number;
}

/** sessionStorage 中存储复制数据的 key */
export const COPY_ORDER_STORAGE_KEY = 'oms:copy-order-data';

// ---- 批量修改类型 ----

/** 批量修改维度 */
export type BatchModifyDimension = 'material' | 'size' | 'quantity';

/** 批量修改结果 */
export interface BatchModifyResult {
  material?: {
    categoryId: string;
    categoryName: string;
    materialTag: MaterialTag;
    materialItemId?: string;
    materialName?: string;
    unitPrice?: number;
    /** Modal 内已加载的数据，回传给父组件更新缓存 */
    loadedMaterials?: MaterialSpu[];
    loadedOrderContext?: OrderContext;
  };
  size?: {
    sizeSpec: Record<string, number>;
  };
  quantity?: number;
}

// ---- 共享计算工具 ----

/** 判断是否为简单物料（按件计价，无面积） */
export const isSimpleItem = (tag: string) =>
  ['raw_material', 'packaging', 'equipment', 'hardware'].includes(tag);

/** 计算明细行价格分解及总价，返回包含所有价格字段的 Partial<CreateOrderItem> */
export function calcItemPrices(item: CreateOrderItem): Pick<
  CreateOrderItem,
  'materialStdUnitPrice' | 'materialStdPrice' | 'craftStdPrice' | 'packageStdPrice' | 'craftCustPrice' | 'packageCustPrice' | 'standardPrice' | 'totalPrice'
> {
  const simple = isSimpleItem(item.materialTag);
  const base = simple ? item.quantity : (item.measure || 0) * item.quantity;

  // 物料价格
  const materialStdUnitPrice = item.unitPrice;
  const materialStdPrice = simple
    ? item.quantity * item.unitPrice
    : (item.measure || 0) * item.quantity * item.unitPrice;

  // 按计价方式计算单项工艺基数
  const getCraftBase = (pricingMethod?: string) => {
    if (pricingMethod === '件') return item.quantity;
    if (pricingMethod === 'm²' || !pricingMethod) return base; // 默认走原逻辑（向后兼容）
    return item.quantity; // kg/米 暂用数量
  };

  // 加工工艺价格
  const craftStdPrice = (item.craftProcesses || []).reduce(
    (sum, c) => sum + c.unitPrice * getCraftBase(c.pricingMethod), 0,
  );
  const craftCustPrice = craftStdPrice; // 客户售价暂与标准售价一致，后续可由合作伙伴规则计算

  // 包装工艺价格
  const packageStdPrice = (item.packageProcesses || []).reduce(
    (sum, p) => sum + p.unitPrice * getCraftBase(p.pricingMethod || p.unit), 0,
  );
  const packageCustPrice = packageStdPrice; // 客户售价暂与标准售价一致，后续可由合作伙伴规则计算

  const standardPrice = materialStdPrice + craftStdPrice + packageStdPrice;

  return {
    materialStdUnitPrice,
    materialStdPrice,
    craftStdPrice,
    packageStdPrice,
    craftCustPrice,
    packageCustPrice,
    standardPrice,
    totalPrice: standardPrice,
  };
}
