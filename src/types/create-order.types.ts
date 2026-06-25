/**
 * 创建订单相关共享类型定义
 *
 * 原位于 components/create-order/types.ts，因被 services 层跨层级引用，
 * 上移至 src/types/ 以消除层级导入违规。
 */

// 物料标签类型 - 对应数据库 sales_order_item.material_tag
export type MaterialTag = 'finished' | 'semi_finished' | 'raw_material' | 'packaging' | 'equipment' | 'hardware';

// 尺寸/特征字段定义（来自 MDM productTemplate.characteristics.variant）
export interface SizeFieldDef {
  key: string;       // 特征编码（characteristic.code），如 'CHAR-O9M9OKN'
  label: string;     // 显示名，如 '宽', '高', '形状'
  unit: string;      // 单位，如 'mm', 'L', 'm'（drawing 类型时为空）
  dataType?: string; // 数据类型：'number' | 'drawing' | 'string' 等，默认 'number'
  inputMode?: string;  // 输入模式：'REQUIRED' | 'OPTIONAL' | 'DERIVED'
  options?: Array<{ value: string; label: string; enableDrawing?: boolean }>;  // 特征选项（drawing/enum 类型时）
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  derivedFormula?: string | null;     // 派生公式
  dependsOnCodes?: string[];          // 依赖的特征编码
}

// 物料级特征字段定义（来自 MDM productTemplate.characteristics.item → material_ext_fields）
export interface ItemFieldDef {
  key: string;           // 特征编码（characteristic.code）
  label: string;         // 特征名称
  dataType: string;      // 数据类型：enum/number/string/date
  unit: string;          // 单位
  isRequired: boolean;   // 是否必填
  options?: Array<{ value: string; label: string }>;  // 枚举值（dataType=enum 时）
}

// 物料 SPU 定义（来自 MDM 物料主数据）
export interface MaterialSpu {
  id: string;
  /** 物料编码（用于关联 BOM 的 itemCode） */
  code: string;
  name: string;
  defaultUnitPrice: number;
  unit: string;
}

// BOM 物料槽位定义（来自 MDM）
export interface MaterialSlot {
  key: string;           // 槽位键，如 'glass1', 'spacer', 'gas', 'glass2'
  label: string;         // 槽位显示名，如 '玻璃1', '间隔条'
  required: boolean;     // 是否必选（取反 BomLineDef.isOptional）
  materialType: string;  // 物料类型，如 'glass', 'spacer', 'gas', 'sealant'
  lossRate?: number;     // 损耗率（来自 quantity.scrapRate）
  formula?: string | null;         // 算料公式（如 "width * height * 2.5 / 1000"）
  formulaVariables?: Record<string, unknown>; // 公式变量映射
  baseQty?: number | null;         // 基础用量
}

// BOM 物料选项（来自 MDM）
export interface MaterialOption {
  id: string;
  name: string;          // 如 '5mm白玻', '12A铝隔条'
  shortName: string;     // 简称，用于拼接品名，如 '5', '12A'
  materialType: string;  // 对应槽位的 materialType
  costUnitPrice: number; // 成本单价
  stdUnitPrice: number;  // 标准售价单价
  unit: string;          // 计量单位
  isDefault?: boolean;   // 是否租户默认物料（来自 availableItems[].isDefault）
}

// MDM 物料分类树节点
export interface CategoryTreeNode {
  id: string;
  name: string;
  parentId: string | null;
  materialTag: MaterialTag;
  children?: CategoryTreeNode[];
  isLeaf?: boolean;
  hasSlots?: boolean;
  hasCraftBom?: boolean;    // 是否有加工工艺BOM
  hasPackageBom?: boolean;  // 是否有包装工艺BOM
  sizeFields?: SizeFieldDef[];  // 该分类的尺寸属性定义，为空/undefined 表示无尺寸
}

/** 自定义产品扩展字段定义（来自 custom_product_fields 配置） */
export interface CustomProductFieldDef {
  name: string;
  type: 'text' | 'number' | 'boolean' | 'select';
  required: boolean;
  unit: string | null;
  options: string[] | null;
}
