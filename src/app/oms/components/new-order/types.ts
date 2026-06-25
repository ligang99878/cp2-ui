/**
 * 新建订单页面类型定义
 *
 * 字段名与后端 CreateFullOrderDto 保持一致。
 */

/** 订单头数据（对应 CreateFullOrderDto 主表字段） */
export interface OrderHeaderData {
  orderType: string;
  deliveryMethod: string;
  priceExecStd: string;
  taxRate: number;
  minMeasureUnit: number;
  partnerId?: string;
  partnerName?: string;
  partnerBrandId?: string;
  partnerBrandName?: string;
  contactPerson?: string;
  contactPhone?: string;
  deliveryDate?: string;
  remark?: string;
}

/** 订单明细行（对应 CreateOrderItemDto 字段） */
export interface OrderItemRow {
  id: string;
  /** 物料分类 ID（可加工品 ID） */
  materialTypeId?: string;
  /** 物料品名 */
  materialName?: string;
  /** 物料类型名称快照 */
  materialType?: string | null;
  /** 数量 */
  quantity: number;
  /** 数量单位 */
  quantityUnit: string;
  /** 宽（mm） */
  width?: number;
  /** 高（mm） */
  height?: number;
  /** 厚（mm） */
  thickness?: number;
  /** 片数 */
  pieces?: number;
  /** 面积（m²） */
  area?: number;
  /** 体积（m³） */
  volume?: number;
  /** 计价计量 */
  measure: number;
  /** 计量单位 */
  measureUnit: string;
  /** 物料标准售价单价 */
  materialStdUnitPrice?: number;
  /** 物料标准售价 */
  materialStdPrice?: number;
  /** 工艺标准售价 */
  craftStdPrice?: number;
  /** 包装标准售价 */
  packageStdPrice?: number;
  /** 标准售价合计 */
  standardPrice?: number;
  /** 成交金额 */
  dealAmount?: number;
  /** 单价（客户售价单价） */
  unitPrice?: number;
  /** 配送方式 */
  deliveryMethod?: string;
  /** 备注 */
  remark?: string;
  /** BOM 选配配置（MDM 模式） */
  bomConfig?: {
    configurableBomId: string;
    selections: Record<string, string>;
    stepSelections?: Record<string, string>;
    productParams?: Record<string, number>;
    configurationHash?: string;
  };
  /** 手工 BOM 数据（兜底） */
  boms?: Array<Record<string, unknown>>;
  /** 手工工艺数据（兜底） */
  crafts?: Array<Record<string, unknown>>;
}

/** 订单汇总 */
export interface OrderSummary {
  totalStandardPrice: number;
  totalDealAmount: number;
  totalQuantity: number;
}

/** 表单字段配置（声明式渲染用） */
export interface HeaderFieldConfig {
  name: string;
  label: string;
  type: 'select' | 'number' | 'date' | 'textarea';
  span: number;
  options?: Array<{ value: string; label: string }>;
  defaultValue?: unknown;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  rules?: Array<{ required?: boolean; message?: string }>;
}
