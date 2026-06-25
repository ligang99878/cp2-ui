/**
 * MDM 主数据类型定义
 * 对应后端 DTO 和 MDM API 响应结构
 */

// ==================== 物料分类树 ====================

/** 物料分类树节点 */
export interface MaterialCategoryTreeNode {
  /** 分类ID */
  id: string;
  /** 分类编码 */
  code?: string;
  /** 分类名称 */
  name: string;
  /** 父级ID */
  parentId: string | null;
  /** 物料标签: finished(成品)/semi_finished(半成品)/raw_material(原料) */
  materialTag?: 'finished' | 'semi_finished' | 'raw_material' | string;
  /** 排序号 */
  sortOrder?: number;
  /** 是否叶子节点 */
  isLeaf?: boolean;
  /** 是否有加工工艺BOM */
  hasCraftBom?: boolean;
  /** 是否有包装工艺BOM */
  hasPackageBom?: boolean;
  /** 尺寸字段定义 */
  sizeFields?: Array<{
    key: string;
    label: string;
    unit: string;
  }>;
  /** 子节点 */
  children?: MaterialCategoryTreeNode[];
  /** 扩展属性 */
  extProps?: Record<string, unknown>;
}

/** 物料分类树响应 */
export type MaterialCategoryTreeResponse = MaterialCategoryTreeNode[];

// ==================== 品类字段画像 ====================

/** 字段定义 */
export interface FieldDefinition {
  /** 字段编码 */
  code: string;
  /** 字段名称 */
  name: string;
  /** 字段类型: string/number/date/boolean/select等 */
  type: string;
  /** 是否必填 */
  required: boolean;
  /** 排序号 */
  sortOrder: number;
  /** 默认值 */
  defaultValue?: string | number | boolean;
  /** 选项列表(当type为select时) */
  options?: Array<{
    label: string;
    value: string | number;
  }>;
  /** 验证规则 */
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
    message?: string;
  };
  /** 扩展属性 */
  extProps?: Record<string, unknown>;
}

/** 字段分组 */
export interface FieldGroup {
  /** 分组编码 */
  code: string;
  /** 分组名称 */
  name: string;
  /** 排序号 */
  sortOrder: number;
  /** 字段列表 */
  fields: FieldDefinition[];
}

/** 品类字段画像响应 */
export interface CategoryFieldProfileResponse {
  /** 品类ID */
  categoryId: string;
  /** 品类名称 */
  categoryName: string;
  /** 字段分组列表 */
  groups: FieldGroup[];
  /** 扩展配置 */
  config?: Record<string, unknown>;
}

// ==================== 工序参数模板 ======================================

/** 参数选项 */
export interface ParamOption {
  /** 选项值 */
  value: string | number;
  /** 选项标签 */
  label: string;
  /** 排序号 */
  sortOrder?: number;
}

/** 参数定义 */
export interface OperationParam {
  /** 参数编码 */
  code: string;
  /** 参数名称 */
  name: string;
  /** 参数类型: input/select/multiselect/number/date等 */
  type: string;
  /** 是否必填 */
  required: boolean;
  /** 排序号 */
  sortOrder: number;
  /** 默认值 */
  defaultValue?: string | number | boolean | string[];
  /** 选项列表(当type为select/multiselect时) */
  options?: ParamOption[];
  /** 单位 */
  unit?: string;
  /** 验证规则 */
  validation?: {
    min?: number;
    max?: number;
    step?: number;
    pattern?: string;
    message?: string;
  };
  /** 提示信息 */
  placeholder?: string;
  /** 依赖条件(控制显示/隐藏) */
  dependencies?: Array<{
    field: string;
    operator: 'eq' | 'ne' | 'gt' | 'lt' | 'in';
    value: string | number | boolean;
  }>;
  /** 扩展属性 */
  extProps?: Record<string, unknown>;
}

/** 参数分组 */
export interface OperationParamGroup {
  /** 分组编码 */
  code: string;
  /** 分组名称 */
  name: string;
  /** 排序号 */
  sortOrder: number;
  /** 参数列表 */
  params: OperationParam[];
}

/** 工序参数模板响应 */
export interface OperationParamsResponse {
  /** 工序ID */
  operationId: string;
  /** 工序名称 */
  operationName: string;
  /** 工序编码 */
  operationCode: string;
  /** 参数分组列表 */
  groups: OperationParamGroup[];
  /** 扩展配置 */
  config?: Record<string, unknown>;
}

// ==================== 合作伙伴查询 ======================================

/** 合作伙伴类型 */
export type PartnerType = 'customer' | 'supplier' | 'carrier' | string;

/** 合作伙伴查询选项 */
export interface PartnerLookupOption {
  /** 合作伙伴ID */
  id: string;
  /** 合作伙伴名称 */
  name: string;
  /** 合作伙伴编码 */
  code?: string;
  /** 联系人 */
  contactPerson?: string;
  /** 联系电话 */
  contactPhone?: string;
  /** 地址 */
  address?: string;
  /** 扩展属性 */
  extProps?: Record<string, unknown>;
}

/** 合作伙伴查询响应 */
export type PartnersLookupResponse = PartnerLookupOption[];
